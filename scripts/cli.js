#!/usr/bin/env node

const { Command } = require('commander');
const path = require('path');
const fs = require('fs');
const { ChannelAnalyzer, loadDataFromFile } = require('./analyzeChannels');
const { DeckGenerator } = require('./generateDeck');
const { DesignTuner } = require('./tuneDesign');

const program = new Command();

/**
 * Marketing Deck Skill CLI
 * Universal interface for marketing analytics and deck generation
 */

// Configure CLI
program
  .name('marketing-deck-skill')
  .description('Generate branded marketing decks from cross-channel analytics data')
  .version('1.0.0');

// Generate command
program
  .command('generate')
  .description('Generate PPTX/PDF deck from marketing data')
  .argument('<input>', 'Input file (JSON or CSV)')
  .argument('<output>', 'Output file path')
  .option('-f, --format <type>', 'Output format: pptx, pdf', 'pptx')
  .option('-b, --brand <theme>', 'Brand theme: modern, corporate, creative', 'modern')
  .option('--theme <theme>', 'Design theme: bold-minimalist, metallic, vibrant-retro, executive', 'bold-minimalist')
  .option('--typography <style>', 'Typography style: standard, bold, oversized', 'standard')
  .option('-t, --title <text>', 'Custom deck title')
  .option('--layouts <json>', 'JSON array of slide layouts (overrides default slide structure)')
  .option('--template <file>', 'Custom Handlebars template')
  .option('--charts-only', 'Generate charts only (no text slides)')
  .option('--compact', 'Create compact version (fewer slides)')
  .option('-v, --verbose', 'Verbose logging')
  .action(async (input, output, options) => {
    try {
      console.log(`🚀 Starting deck generation...`);

      if (options.verbose) {
        console.log(`Input: ${input}`);
        console.log(`Output: ${output}`);
        console.log(`Format: ${options.format}`);
        console.log(`Brand: ${options.brand}`);
        console.log(`Theme: ${options.theme}`);
        console.log(`Typography: ${options.typography}`);
        console.log(`Title: ${options.title || 'Auto-generated'}`);
      }

      // Validate inputs
      if (!fs.existsSync(input)) {
        throw new Error(`Input file not found: ${input}`);
      }

      // Validate output format
      if (!['pptx', 'pdf'].includes(options.format)) {
        throw new Error(`Invalid format: ${options.format}. Use 'pptx' or 'pdf'`);
      }

      // Validate brand theme
      const validBrands = ['modern', 'corporate', 'creative'];
      if (!validBrands.includes(options.brand)) {
        throw new Error(`Invalid brand theme: ${options.brand}. Use: ${validBrands.join(', ')}`);
      }

      // Validate design theme
      const designTuner = new DesignTuner();
      const validThemes = designTuner.getAvailableThemes().map(t => t.name);
      if (!designTuner.validateTheme(options.theme)) {
        throw new Error(`Invalid design theme: ${options.theme}. Use: ${validThemes.join(', ')}`);
      }

      // Validate typography
      const validTypography = ['standard', 'bold', 'oversized'];
      if (!validTypography.includes(options.typography)) {
        throw new Error(`Invalid typography: ${options.typography}. Use: ${validTypography.join(', ')}`);
      }

      // Parse layouts JSON if provided
      let layouts = null;
      if (options.layouts) {
        try {
          layouts = JSON.parse(options.layouts);
          if (!Array.isArray(layouts)) {
            throw new Error('Layouts must be a JSON array');
          }
        } catch (error) {
          throw new Error(`Invalid layouts JSON: ${error.message}`);
        }
      }

      // Ensure output directory exists
      const outputDir = path.dirname(path.resolve(output));
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Generate deck
      const generator = new DeckGenerator({
        format: options.format,
        brand: options.brand,
        theme: options.theme,
        typography: options.typography,
        title: options.title,
        compact: options.compact,
        chartsOnly: options.chartsOnly,
        layouts: layouts
      });

      const result = await generator.generate(input, output);

      console.log(`✅ Success! Deck saved to: ${result.file}`);
      console.log(`🎨 Generated ${options.format.toUpperCase()} with ${options.theme} theme and ${options.brand} branding`);

      if (options.verbose) {
        // Show summary stats
        const data = loadDataFromFile(input);
        const analyzer = new ChannelAnalyzer(data);
        const analytics = analyzer.analyze();

        console.log(`\n📈 Campaign Summary:`);
        console.log(`   Channels: ${analytics.summary.total_channels}`);
        console.log(`   Total Impressions: ${formatNumber(analytics.summary.total_impressions)}`);
        console.log(`   Total Conversions: ${formatNumber(analytics.summary.total_conversions)}`);
        console.log(`   Overall ROAS: ${analytics.summary.overall_roas.toFixed(1)}x`);
        console.log(`   Best Channel: ${analytics.summary.best_performing_channel}`);
      }

    } catch (error) {
      console.error(`❌ Generation failed: ${error.message}`);
      if (options.verbose) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

// Analyze command
program
  .command('analyze')
  .description('Analyze marketing data and generate insights')
  .argument('<input>', 'Input file (JSON or CSV)')
  .option('-o, --output <file>', 'Output analysis JSON file')
  .option('--insights-only', 'Generate insights only')
  .option('--metrics-only', 'Calculate metrics only')
  .option('-v, --verbose', 'Verbose logging')
  .action((input, options) => {
    try {
      console.log(`🔍 Analyzing marketing data from: ${input}`);

      if (!fs.existsSync(input)) {
        throw new Error(`Input file not found: ${input}`);
      }

      const data = loadDataFromFile(input);
      const analyzer = new ChannelAnalyzer(data);
      const results = analyzer.analyze();

      if (options.output) {
        // Ensure output directory exists
        const outputDir = path.dirname(path.resolve(options.output));
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }

        fs.writeFileSync(options.output, JSON.stringify(results, null, 2));
        console.log(`✅ Analysis saved to: ${options.output}`);
      }

      if (!options.metricsOnly) {
        console.log(`\n📊 Campaign Analysis Results:`);
        console.log(`   Campaign: ${results.summary.campaign}`);
        console.log(`   Period: ${results.summary.period}`);
        console.log(`   Channels: ${results.summary.total_channels}`);
        console.log(`   Total Impressions: ${formatNumber(results.summary.total_impressions)}`);
        console.log(`   Total Conversions: ${formatNumber(results.summary.total_conversions)}`);
        console.log(`   Total Revenue: $${formatNumber(results.summary.total_revenue)}`);
        console.log(`   Overall ROAS: ${results.summary.overall_roas.toFixed(1)}x`);
        console.log(`   Overall ROI: ${results.summary.overall_roi.toFixed(1)}%`);
        console.log(`   Best Channel: ${results.summary.best_performing_channel}`);

        if (!options.insightsOnly) {
          console.log(`\n💡 Key Insights:`);
          results.insights.forEach((insight, index) => {
            console.log(`   ${index + 1}. ${insight}`);
          });
        }
      }

      if (options.verbose && !options.insightsOnly) {
        console.log(`\n📈 Channel Rankings (by ROAS):`);
        results.rankings.by_roas.slice(0, 5).forEach((channel, index) => {
          console.log(`   ${index + 1}. ${channel.name}: ${channel.roas.toFixed(1)}x`);
        });
      }

    } catch (error) {
      console.error(`❌ Analysis failed: ${error.message}`);
      if (options.verbose) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

// Info command
program
  .command('info')
  .description('Show skill information and available options')
  .action(() => {
    console.log(`
🎯 Marketing Deck Skill v1.0.0
   Generate branded PPTX/PDF decks from cross-channel marketing analytics

📁 Skill Structure:
   ├── SKILL.md              # Skill documentation and usage
   ├── scripts/               # Core functionality
   │   ├── cli.js            # This CLI interface
   │   ├── analyzeChannels.js # Data analysis engine
   │   └── generateDeck.js   # Deck generation engine
   ├── resources/            # Templates and sample data
   └── outputs/              # Generated files

🎨 Available Brand Themes:
   • modern     - Clean blue/green palette
   • corporate  - Professional navy/gray tones
   • creative   - Vibrant purple/coral colors

📊 Supported Input Formats:
   • JSON       - Structured marketing data
   • CSV        - Spreadsheet-style data

📈 Generated Slide Types:
   • Title slide with branding
   • Executive summary with KPIs
   • Individual channel performance
   • Cross-channel comparisons
   • ROI analysis with charts
   • Performance trends (if available)
   • Key insights and recommendations
   • Summary and next steps

🚀 Quick Examples:

   # Generate PPTX deck
   npm run generate -- sample-data.json outputs/report.pptx

   # Analyze data only
   npm run analyze -- sample-data.json

   # Generate PDF with corporate branding
   npm run generate -- data.csv outputs/report.pdf --format pdf --brand corporate

   # Create compact charts-only version
   npm run generate -- data.json outputs/charts.pptx --charts-only --compact

🔗 Agent Integration:
   ./run-skill.sh "generate deck from data.json --format pptx"

📚 For detailed usage, see SKILL.md
    `);
  });

// Validate command
program
  .command('validate')
  .description('Validate input data file format and structure')
  .argument('<input>', 'Input file to validate')
  .action((input) => {
    try {
      console.log(`🔍 Validating: ${input}`);

      if (!fs.existsSync(input)) {
        throw new Error(`File not found: ${input}`);
      }

      const data = loadDataFromFile(input);

      // Basic validation
      console.log(`✅ File format: Valid ${path.extname(input).toUpperCase()}`);

      if (data.campaign) {
        console.log(`✅ Campaign: ${data.campaign}`);
      }

      if (data.period) {
        console.log(`✅ Period: ${data.period}`);
      }

      if (data.channels && Array.isArray(data.channels)) {
        console.log(`✅ Channels: ${data.channels.length} found`);

        // Check channel data quality
        const validChannels = data.channels.filter(channel => {
          return channel.name && channel.impressions && channel.clicks &&
                 channel.conversions && channel.spend !== undefined;
        });

        console.log(`✅ Valid channel records: ${validChannels.length}/${data.channels.length}`);

        if (validChannels.length < data.channels.length) {
          console.log(`⚠️  Some channels missing required fields (name, impressions, clicks, conversions, spend)`);
        }

        // Check for revenue data
        const channelsWithRevenue = data.channels.filter(c => c.revenue !== undefined);
        console.log(`💰 Channels with revenue data: ${channelsWithRevenue.length}/${data.channels.length}`);

      } else {
        throw new Error('No channels array found in data');
      }

      if (data.branding) {
        console.log(`🎨 Custom branding: Detected`);
      }

      console.log(`\n✅ Validation complete! Data is ready for analysis.`);

    } catch (error) {
      console.error(`❌ Validation failed: ${error.message}`);
      process.exit(1);
    }
  });

// Helper function to format numbers
function formatNumber(num) {
  if (num >= 1000000000) return (num / 1000000000).toFixed(1) + 'B';
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

// Error handling
program.on('command:*', (unknownCommand) => {
  console.error(`❌ Unknown command: ${unknownCommand[0]}`);
  console.log(`Run 'marketing-deck-skill --help' for available commands.`);
  process.exit(1);
});

// Handle no command provided
if (process.argv.length === 2) {
  program.help();
}

// Parse CLI arguments
program.parse();
