# Marketing Deck Skill

A universal, agent-agnostic skill for generating branded PPTX and PDF marketing performance decks from cross-channel analytics data.

## Overview

This skill transforms marketing data (impressions, clicks, conversions, spend, revenue) across multiple channels into professional presentation decks with charts, insights, and performance analysis.

## Features

- **Cross-Channel Analysis**: Process data from email, social, search, content, and influencer marketing
- **Automated Insights**: Generate actionable recommendations based on ROAS, ROI, and efficiency metrics
- **Branded Presentations**: Multiple themes (modern, corporate, creative) with customizable colors
- **Multiple Formats**: Generate PPTX (editable) or PDF (print-ready) decks
- **Agent Agnostic**: Works with any AI agent that supports bash execution and filesystem access
- **Data Flexibility**: Supports JSON and CSV input formats

## Quick Start

### Prerequisites
```bash
Node.js 18+ installed
npm or yarn package manager
```

### Installation
```bash
cd marketing-deck-skill
npm install
```

### Basic Usage
```bash
# Generate PPTX deck
npm run generate -- resources/sample-data/cross-channel-metrics.json outputs/marketing-deck.pptx

# Generate PDF with corporate branding
npm run generate -- resources/sample-data/cross-channel-metrics.json outputs/report.pdf --format pdf --brand corporate

# Analyze data only
npm run analyze -- resources/sample-data/marketing-campaigns.csv
```

## CLI Commands

### Generate Deck
```bash
npm run generate -- <input-file> <output-file> [options]

Options:
  -f, --format <type>     Output format: pptx, pdf (default: pptx)
  -b, --brand <theme>     Brand theme: modern, corporate, creative (default: modern)
  -t, --title <text>      Custom deck title
  --charts-only           Generate charts only (no text slides)
  --compact               Create compact version (fewer slides)
```

### Analyze Data
```bash
npm run analyze -- <input-file> [options]

Options:
  -o, --output <file>     Save analysis to JSON file
  --insights-only         Show insights only
  --metrics-only          Show metrics only
```

### Validate Data
```bash
npm run validate -- <input-file>
```

### Show Info
```bash
npm run info
```

## Data Format

### JSON Structure
```json
{
  "campaign": "Q4 2025 Marketing Performance",
  "period": "2025-Q4",
  "channels": [
    {
      "name": "Email Marketing",
      "impressions": 150000,
      "clicks": 7500,
      "conversions": 1125,
      "spend": 5000,
      "revenue": 45000
    }
  ],
  "branding": {
    "primaryColor": "#1a73e8",
    "fontFamily": "Arial"
  }
}
```

### CSV Format
```csv
Channel,Impressions,Clicks,Conversions,Spend,Revenue
Email Marketing,150000,7500,1125,5000,45000
Social Media,300000,12000,1800,8000,72000
```

## Generated Deck Structure

1. **Title Slide** - Campaign name and branding
2. **Executive Summary** - Key metrics and KPIs
3. **Channel Performance** - Individual channel breakdowns
4. **Cross-Channel Comparison** - Side-by-side performance
5. **ROI Analysis** - Return metrics and efficiency scores
6. **Trend Analysis** - Performance over time (if data available)
7. **Key Insights** - Automated recommendations
8. **Summary & Next Steps** - Conclusions and actions

## Agent Integration

### Universal Bash Interface
```bash
# Any agent with bash access can use this skill
./run-skill.sh "generate deck from data.json --format pptx --brand modern"
```

### Claude/Cursor Integration
1. Reference `SKILL.md` for capabilities
2. Use bash commands to execute the skill
3. Access generated files in the `outputs/` directory

### Other Agents
Works with any AI agent that can:
- Execute bash commands
- Read/write files
- Access Node.js runtime

## Sample Data

The skill includes sample data files:
- `resources/sample-data/cross-channel-metrics.json` - Comprehensive JSON example
- `resources/sample-data/marketing-campaigns.csv` - CSV format example

## Customization

### Brand Themes
Modify `resources/templates/brand-styles.json` to add custom themes:

```json
{
  "your-theme": {
    "primaryColor": "#your-color",
    "secondaryColor": "#your-color",
    "fontFamily": "Your Font",
    "chartColors": ["#color1", "#color2", "#color3"]
  }
}
```

### Custom Templates
Use Handlebars templates in `resources/templates/` for advanced customization.

## Performance

- **Small datasets** (< 5 channels): < 5 seconds
- **Medium datasets** (5-15 channels): < 15 seconds
- **Large datasets**: < 30 seconds

## File Limits

- **Input files**: < 10MB
- **Generated PPTX**: < 50MB
- **Generated PDF**: < 20MB
- **Maximum channels**: 20

## Troubleshooting

### Common Issues

**"File not found" errors**
- Ensure input file paths are correct
- Use absolute paths or paths relative to skill directory

**"Invalid data format" errors**
- Validate JSON syntax: `node -e "JSON.parse(require('fs').readFileSync('file.json'))"`
- Check CSV headers match expected format

**Large file generation**
- Use `--compact` flag for smaller decks
- Split large datasets into multiple runs

**Chart rendering issues**
- Ensure sufficient data points for charts
- Check that numeric fields contain valid numbers

### Validation
```bash
# Validate input file
npm run validate -- your-data.json

# Check skill installation
npm run info
```

## Development

### Project Structure
```
marketing-deck-skill/
├── SKILL.md              # Skill documentation
├── scripts/               # Core functionality
│   ├── cli.js            # Command-line interface
│   ├── analyzeChannels.js # Analytics engine
│   └── generateDeck.js   # Deck generation engine
├── resources/            # Templates and data
│   ├── templates/        # Handlebars templates
│   └── sample-data/      # Example files
├── outputs/              # Generated files
├── package.json          # Dependencies
├── run-skill.sh          # Bash wrapper
└── README.md            # This file
```

### Adding New Features
1. Extend analytics in `scripts/analyzeChannels.js`
2. Add chart types in `scripts/generateDeck.js`
3. Update CLI commands in `scripts/cli.js`
4. Document in `SKILL.md`

## License

MIT License - see `SKILL.md` for details.

## Support

For issues and questions:
1. Check `SKILL.md` for detailed usage
2. Run `npm run validate -- <file>` to check data
3. Use `npm run info` for available options
4. Review sample data for format reference
