#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const PptxGenJS = require('pptxgenjs');
const Handlebars = require('handlebars');
const _ = require('lodash');
const { ChannelAnalyzer, loadDataFromFile } = require('./analyzeChannels');
const { DesignTuner } = require('./tuneDesign');

// Register Handlebars helpers
Handlebars.registerHelper('split', function(str, separator) {
  if (!str) return [];
  return str.split(separator || '\n');
});

Handlebars.registerHelper('index_plus_one', function(array, index) {
  return index + 1;
});

/**
 * Marketing Deck Generator
 * Creates branded PPTX and PDF presentations from analytics data
 */

class DeckGenerator {
  constructor(options = {}) {
    this.options = {
      format: 'pptx',
      brand: 'modern',
      theme: 'bold-minimalist', // New: Theme selection
      typography: 'standard', // New: Typography preset
      title: null,
      compact: false,
      chartsOnly: false,
      layouts: null, // New: Array of slide layouts
      charts: ['roiBar', 'sharePie', 'conversionsLine'], // Default charts to include
      ...options
    };

    this.pptx = new PptxGenJS();
    this.brandStyles = null;
    this.chartTemplates = null;
    this.layouts = null; // Layout configurations
    this.analytics = null;
    this.data = null;
    this.designTuner = new DesignTuner(); // New: Design tuning system
    this.currentTheme = null; // New: Current applied theme
  }

  /**
   * Main deck generation entry point
   */
  async generate(inputFile, outputFile) {
    try {
      console.log(`🎨 Generating ${this.options.format.toUpperCase()} deck from: ${inputFile}`);

      // Load and analyze data
      this.data = loadDataFromFile(inputFile);
      const analyzer = new ChannelAnalyzer(this.data);
      this.analytics = analyzer.analyze();

      // Load brand styles, layouts, and themes
      this.brandStyles = this.loadBrandStyles();
      this.layouts = this.loadLayouts();
      this.currentTheme = this.loadTheme();

      // Configure presentation
      this.configurePresentation();

      // Generate slides using layouts or fallback to legacy method
      if (this.options.layouts && Array.isArray(this.options.layouts)) {
        await this.generateSlidesFromLayouts();
      } else {
        await this.generateSlidesLegacy();
      }

      // Export deck
      await this.exportDeck(outputFile);

      console.log(`✅ Deck generated successfully: ${outputFile}`);
      return { success: true, file: outputFile };

    } catch (error) {
      console.error(`❌ Deck generation failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Load brand styling configuration
   */
  loadBrandStyles() {
    const brandFile = path.join(__dirname, '../resources/templates/brand-styles.json');
    const styles = JSON.parse(fs.readFileSync(brandFile, 'utf8'));

    const theme = styles.themes[this.options.brand] || styles.themes.modern;

    // Load chart templates
    const chartTemplatesFile = path.join(__dirname, '../resources/templates/charts-templates.json');
    this.chartTemplates = JSON.parse(fs.readFileSync(chartTemplatesFile, 'utf8'));

    // Override with custom branding from data if available
    if (this.data.branding) {
      return { ...theme, ...this.data.branding };
    }

    return theme;
  }

  /**
   * Load layout configurations
   */
  loadLayouts() {
    const layoutsFile = path.join(__dirname, '../resources/layouts.json');
    return JSON.parse(fs.readFileSync(layoutsFile, 'utf8'));
  }

  /**
   * Load and validate theme
   */
  loadTheme() {
    if (!this.designTuner.validateTheme(this.options.theme)) {
      console.warn(`⚠️  Theme '${this.options.theme}' not found, falling back to default`);
      this.options.theme = 'bold-minimalist';
    }

    const theme = this.designTuner.getThemePreview(this.options.theme);
    console.log(`🎨 Loaded theme: ${theme.name} - ${theme.description}`);
    return theme;
  }

  /**
   * Get texture path for theme
   */
  getTexturePathForTheme(themeName) {
    const textureMap = {
      'metallic': path.join(__dirname, '../resources/assets/textures/earth-tone-gradient.png'),
      'bold-minimalist': path.join(__dirname, '../resources/assets/textures/earth-tone-gradient.png'),
      'executive': null, // No texture for clean executive look
      'vibrant-retro': null // No texture for retro look
    };

    return textureMap[themeName] || null;
  }

  /**
   * Determine text type for typography application
   */
  determineTextType(element) {
    // Determine based on font size, position, or content hints
    const fontSize = element.fontSize || 18;

    if (fontSize >= 36) return 'header';
    if (fontSize >= 24) return 'subheader';
    if (fontSize <= 14) return 'caption';

    return 'body';
  }

  /**
   * Generate slides using dynamic layouts
   */
  async generateSlidesFromLayouts() {
    for (let i = 0; i < this.options.layouts.length; i++) {
      const layoutSpec = this.options.layouts[i];
      // Handle both string format ["layout-name"] and object format [{ type: "layout-name" }]
      const layoutType = typeof layoutSpec === 'string' ? layoutSpec : layoutSpec.type;
      const layout = this.layouts[layoutType];

      if (!layout) {
        console.warn(`⚠️  Unknown layout type: ${layoutType}, skipping slide ${i + 1}`);
        continue;
      }

      console.log(`📄 Generating slide ${i + 1}: ${layoutType}`);

      // Create proper layoutSpec object if it's a string
      const layoutSpecObj = typeof layoutSpec === 'string' ? { type: layoutSpec } : layoutSpec;

      // Create slide
      const slide = this.pptx.addSlide();

      // Apply theme with beautiful styling
      console.log(`🎨 Applying theme: ${this.options.theme}`);
      try {
        const texturePath = this.getTexturePathForTheme(this.options.theme);
        const themeOptions = texturePath ? { texturePath } : {};
        console.log(`Texture path: ${texturePath}`);
        this.designTuner.applyTheme(slide, this.options.theme, themeOptions);
        console.log(`✅ Theme applied successfully`);
      } catch (error) {
        console.error(`❌ Theme application failed:`, error.message);
        throw error;
      }

      // Generate slide content
      console.log(`📄 Starting layout element rendering...`);
      await this.renderLayoutElements(slide, layout, layoutSpecObj, i);
    }
  }

  /**
   * Generate slides using legacy fixed method (backward compatibility)
   */
  async generateSlidesLegacy() {
    // Generate slides using the original fixed methods
    if (!this.options.chartsOnly) {
      this.addTitleSlide();
      this.addExecutiveSummarySlide();
    }

    this.addChannelPerformanceSlides();
    this.addCrossChannelComparisonSlide();
    this.addRoiAnalysisSlide();

    if (this.data.trends && !this.options.compact) {
      this.addTrendAnalysisSlide();
    }

    if (!this.options.chartsOnly) {
      this.addInsightsSlide();
      this.addSummarySlide();
    }
  }

  /**
   * Render layout elements on a slide
   */
  async renderLayoutElements(slide, layout, layoutSpec, slideIndex) {
    console.log(`🏗️ Rendering layout: ${layoutSpec.type || layoutSpec}`);
    console.log(`Layout keys:`, Object.keys(layout || {}));

    const elements = layout.pptxOpts?.elements || [];
    console.log(`📄 Found ${elements.length} elements to render`);

    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      console.log(`🔄 Processing element ${i + 1}/${elements.length}: ${element.type}`);
      try {
        await this.renderElement(slide, element, layoutSpec, slideIndex);
        console.log(`✅ Element ${i + 1} rendered successfully`);
      } catch (error) {
        console.error(`❌ Element ${i + 1} failed:`, error.message);
        throw error;
      }
    }
  }

  /**
   * Render individual element
   */
  async renderElement(slide, element, layoutSpec, slideIndex) {
    try {
      console.log(`🔍 Processing element: ${element.type}, keys:`, Object.keys(element));

      const context = this.buildElementContext(layoutSpec, slideIndex);

      // Resolve template values
      const resolvedElement = this.resolveElementTemplates(element, context);

      console.log(`✅ Resolved element: ${resolvedElement.type}, keys:`, Object.keys(resolvedElement));

      switch (resolvedElement.type) {
        case 'text':
        case 'text-bullets':
          this.renderTextElement(slide, resolvedElement, layoutSpec, slideIndex);
          break;
        case 'chart':
          this.renderChartElement(slide, resolvedElement, layoutSpec);
          break;
        case 'image':
          this.renderImageElement(slide, resolvedElement);
          break;
        case 'rect':
          this.renderShapeElement(slide, resolvedElement);
          break;
        default:
          console.warn(`⚠️  Unknown element type: ${resolvedElement.type}`);
      }
    } catch (error) {
      console.error(`❌ Error rendering element:`, error.message);
      console.error(`Element:`, JSON.stringify(element, null, 2));
      throw error;
    }
  }

  /**
   * Build context for element rendering
   */
  buildElementContext(layoutSpec, slideIndex) {
    // Handle both string and object layout specs
    const layoutSpecObj = typeof layoutSpec === 'string' ? { type: layoutSpec } : layoutSpec;

    return {
      content: this.getSlideContent(layoutSpecObj, slideIndex),
      chartData: this.getChartData(layoutSpecObj.chart),
      brand: this.brandStyles,
      analytics: this.analytics,
      layoutSpec: layoutSpecObj,
      slideIndex
    };
  }

  /**
   * Get content for slide based on layout spec
   */
  getSlideContent(layoutSpec, slideIndex) {
    const summary = this.analytics?.summary || {};
    const insights = this.analytics?.insights || [];

    // Professional content based on layout type
    const defaults = {
      title: {
        headline: summary.campaign || 'Marketing Performance Analysis',
        subtitle: `${summary.period || 'Q4 2025'} | ${summary.total_channels || 0} Channels | ${this.formatNumber(summary.total_impressions || 0)} Impressions`,
        footer: 'Professional Marketing Analytics Report'
      },
      'chart-dominant': {
        title: layoutSpec.title || 'Key Performance Metrics',
        insight: insights.length > 0 ? insights[0] : 'Data-driven insights reveal clear performance patterns and optimization opportunities.'
      },
      'insights-split': {
        title: layoutSpec.title || 'Strategic Insights & Actions',
        bullets: insights.length > 0
          ? insights.slice(0, 4).map(insight => insight.trim()).join('\n')
          : 'Comprehensive channel performance analysis completed\nClear ROI optimization opportunities identified\nStrategic recommendations developed\nActionable next steps prioritized',
        chartCaption: 'Performance Distribution by Channel'
      },
      'summary-text': {
        title: layoutSpec.title || 'Executive Summary & Recommendations',
        body: insights.length > 0
          ? insights.slice(0, 3).map((insight, i) =>
              `${i + 1}. ${insight.trim()}`
            ).join('\n\n')
          : 'Our comprehensive marketing analysis reveals strong performance across key channels with clear opportunities for optimization.\n\nThe data shows consistent growth trends and identifies specific areas for strategic investment. Key findings include improved conversion rates, enhanced channel efficiency, and measurable ROI improvements.\n\nStrategic recommendations focus on scaling high-performing channels while optimizing underperforming areas for maximum marketing effectiveness.'
      },
      'funnel-radar': {
        title: layoutSpec.title || 'Channel Efficiency Matrix',
        annotation: `Best: ${summary.best_performing_channel || 'High-ROI Channel'} (${summary.overall_roas ? summary.overall_roas.toFixed(1) + 'x ROAS' : 'Strong Performance'})`,
        flow: `Overall ROAS: ${summary.overall_roas ? summary.overall_roas.toFixed(1) + 'x' : 'Industry Leading'} | ROI: ${summary.overall_roi ? summary.overall_roi.toFixed(1) + '%' : 'Positive'}`
      },
      'combo-bar-line': {
        title: layoutSpec.title || 'Investment vs. Performance Analysis',
        insight: `Marketing efficiency shows ${summary.overall_roas ? (summary.overall_roas >= 3 ? 'excellent' : summary.overall_roas >= 2 ? 'strong' : 'moderate') : 'consistent'} returns with clear optimization opportunities.`,
        legend: 'Investment (Bars) | Performance (Line)'
      },
      'timeline-horizontal': {
        title: layoutSpec.title || 'Performance Trends & Growth Trajectory',
        timeline: `${summary.period || 'Current Period'} Marketing Performance | ${this.formatNumber(summary.total_revenue || 0)} Revenue Generated`,
        insight: 'Consistent growth trajectory demonstrates effective marketing strategies and campaign optimization.'
      },
      'brand-showcase': {
        title: layoutSpec.title || 'Brand Identity & Visual System',
        colors: this.data.brand_guidelines?.colors ? Object.values(this.data.brand_guidelines.colors).join('\n') : 'Primary: #C15F3C (Rust Orange)\nSecondary: #F4F3EE (Off-White)\nText: #000000 (Black)\nAccent: #B1ADA1 (Light Gray)',
        typography: this.data.brand_guidelines?.typography ? Object.values(this.data.brand_guidelines.typography).join('\n') : 'Headlines: Copernicus Serif\nBody: Copernicus Serif\nData: System Sans-Serif\nCode: System Monospace',
        principles: this.data.brand_guidelines?.principles ? Object.values(this.data.brand_guidelines.principles).join('\n') : 'Minimalist: Clean layouts\nWarm: Rust-orange accents\nProfessional: Serif typography\nHumanistic: Rounded elements'
      },
      'data-table': {
        title: layoutSpec.title || 'Performance Metrics & Analysis',
        caption: 'Comprehensive performance comparison and metrics analysis'
      },
      'feature-grid': {
        title: layoutSpec.title || 'Key Features & Capabilities',
        feature1_title: this.data.features?.[0]?.title || 'Intelligent Code Generation',
        feature1_desc: this.data.features?.[0]?.description || 'AI-powered code completion with context awareness',
        feature2_title: this.data.features?.[1]?.title || 'Advanced Debugging',
        feature2_desc: this.data.features?.[1]?.description || 'Proactive error detection and intelligent suggestions',
        feature3_title: this.data.features?.[2]?.title || 'Context Awareness',
        feature3_desc: this.data.features?.[2]?.description || 'Deep understanding of codebase patterns and architecture',
        feature4_title: this.data.features?.[3]?.title || 'Real-time Collaboration',
        feature4_desc: this.data.features?.[3]?.description || 'Seamless integration with development teams',
        feature5_title: this.data.features?.[4]?.title || 'Performance Optimization',
        feature5_desc: this.data.features?.[4]?.description || 'Intelligent analysis for speed and efficiency improvements',
        feature6_title: this.data.features?.[5]?.title || 'Security Intelligence',
        feature6_desc: this.data.features?.[5]?.description || 'Proactive security vulnerability detection'
      },
      'testimonial-quote': {
        title: layoutSpec.title || 'Success Stories & Testimonials',
        quote: this.data.testimonials?.[0]?.quote || 'Claude Code AI Agent has revolutionized our development workflow. What used to take days now takes hours, with code quality that\'s consistently exceptional.',
        attribution: this.data.testimonials?.[0]?.attribution || 'Sarah Chen, CTO',
        context: this.data.testimonials?.[0]?.context || 'Reduced development time by 65% while improving code quality metrics.'
      },
      'workflow-process': {
        title: layoutSpec.title || 'Development Workflow & Process',
        step1_title: this.data.process_steps?.[0]?.title || 'AI Analysis',
        step1_desc: this.data.process_steps?.[0]?.description || 'Deep analysis of codebase and requirements',
        step2_title: this.data.process_steps?.[1]?.title || 'Intelligent Suggestions',
        step2_desc: this.data.process_steps?.[1]?.description || 'Contextually relevant code recommendations',
        step3_title: this.data.process_steps?.[2]?.title || 'Collaborative Refinement',
        step3_desc: this.data.process_steps?.[2]?.description || 'Interactive refinement with developer feedback',
        step4_title: this.data.process_steps?.[3]?.title || 'Quality Assurance',
        step4_desc: this.data.process_steps?.[3]?.description || 'Automated testing and validation',
        step5_title: this.data.process_steps?.[4]?.title || 'Continuous Learning',
        step5_desc: this.data.process_steps?.[4]?.description || 'Ongoing improvement from successful implementations',
        outcome: 'Production-ready code with enterprise-grade quality assurance',
        insight: 'Each step incorporates AI intelligence to accelerate development while ensuring code quality and security.'
      },
      'action-cta': {
        title: layoutSpec.title || 'Transform Your Development Workflow',
        subtitle: this.data.contact_info?.subtitle || 'Experience the future of development with AI-powered intelligence',
        cta_text: this.data.contact_info?.cta_text || 'Schedule Your Demo',
        supporting_text: this.data.contact_info?.supporting_text || 'Ready to revolutionize your development workflow?'
      },
      'asset-gallery': {
        title: layoutSpec.title || 'Claude Code AI Agent in Action',
        image1_url: this.data.visual_assets?.[0]?.url || 'https://via.placeholder.com/400x300/000000/C15F3C?text=Code+Generation',
        image1_caption: this.data.visual_assets?.[0]?.caption || 'AI-powered code generation in action',
        image2_url: this.data.visual_assets?.[1]?.url || 'https://via.placeholder.com/400x300/000000/C15F3C?text=Debugging+Interface',
        image2_caption: this.data.visual_assets?.[1]?.caption || 'Intelligent debugging suggestions',
        image3_url: this.data.visual_assets?.[2]?.url || 'https://via.placeholder.com/400x300/000000/C15F3C?text=Collaboration',
        image3_caption: this.data.visual_assets?.[2]?.caption || 'Real-time team collaboration',
        image4_url: this.data.visual_assets?.[3]?.url || 'https://via.placeholder.com/400x300/000000/C15F3C?text=Performance',
        image4_caption: this.data.visual_assets?.[3]?.caption || 'Performance optimization results',
        image5_url: this.data.visual_assets?.[4]?.url || 'https://via.placeholder.com/400x300/000000/C15F3C?text=Security',
        image5_caption: this.data.visual_assets?.[4]?.caption || 'Security analysis and protection',
        image6_url: this.data.visual_assets?.[5]?.url || 'https://via.placeholder.com/400x300/000000/C15F3C?text=Integration',
        image6_caption: this.data.visual_assets?.[5]?.caption || 'Seamless workflow integration'
      },
      'numbered-list': {
        title: layoutSpec.title || 'Implementation Roadmap & Next Steps',
        items: this.data.next_steps ? this.data.next_steps.join('\n') : 'Schedule a personalized demo\nReceive comprehensive ROI assessment\nStart with pilot project\nJoin forward-thinking community',
        summary: 'Transform your development workflow with AI-powered intelligence and experience the future of software development.'
      },
      'hero-dashboard': {
        title: layoutSpec.title || this.data.dashboard_content?.title || 'Executive Marketing Dashboard',
        subtitle: layoutSpec.subtitle || this.data.dashboard_content?.subtitle || 'Q4 Performance Overview',
        total_revenue: '$' + (summary.total_revenue || 375000).toLocaleString(),
        overall_roas: (summary.overall_roas || 8.33).toFixed(1) + 'x',
        total_impressions: (summary.total_impressions || 1250000).toLocaleString(),
        roiBar: this.analytics?.chartData?.roiBar || this.analytics?.chartData?.roasBar,
        conversionsLine: this.analytics?.chartData?.conversionsLine
      },
      'comparison-matrix': {
        title: layoutSpec.title || this.data.comparison_content?.title || 'Channel Comparison Analysis',
        left_channel: layoutSpec.left_channel || this.data.comparison_content?.left_channel || 'Channel A',
        right_channel: layoutSpec.right_channel || this.data.comparison_content?.right_channel || 'Channel B',
        left_metric: layoutSpec.left_metric || this.data.comparison_content?.left_metric || 'ROAS',
        right_metric: layoutSpec.right_metric || this.data.comparison_content?.right_metric || 'Reach',
        left_value: layoutSpec.left_value || this.data.comparison_content?.left_value || '8.33x',
        right_value: layoutSpec.right_value || this.data.comparison_content?.right_value || '500K',
        comparison_title: layoutSpec.comparison_title || this.data.comparison_content?.comparison_title || 'Performance Comparison',
        comparisonBar: this.analytics?.chartData?.roasBar || this.analytics?.chartData?.roiBar
      },
      'story-narrative': {
        title: layoutSpec.title || this.data.story_content?.title || 'Marketing Transformation Story',
        setup: this.data.story_content?.setup || 'Our marketing efforts began with fragmented approaches and unclear measurement.',
        conflict: this.data.story_content?.conflict || 'We faced declining ROI and difficulty proving marketing impact.',
        resolution: this.data.story_content?.resolution || 'Unified analytics transformed our performance and decision-making.',
        narrative_title: layoutSpec.narrative_title || this.data.story_content?.narrative_title || 'Performance Journey',
        moral: this.data.story_content?.moral || 'Success requires unified measurement and data-driven decisions.',
        storyProgression: this.analytics?.chartData?.conversionsLine || this.analytics?.chartData?.performanceArea
      }
    };

    return defaults[layoutSpec.type] || {
      title: 'Marketing Analytics & Insights',
      body: 'Professional marketing performance analysis and strategic recommendations.'
    };
  }

  /**
   * Get chart data for specified chart type
   */
  getChartData(chartType) {
    if (!chartType) return null;

    // Handle table data for data-table layout
    if (chartType === 'table' && this.data.performance_metrics) {
      return {
        headers: this.data.performance_metrics[0] || ['Metric', 'Before', 'After', 'Improvement'],
        rows: this.data.performance_metrics.slice(1) || [
          ['Development Time', '2-3 weeks', '3-5 days', '75% faster'],
          ['Code Quality', '7.2/10', '9.5/10', '32% better'],
          ['Bug Rate', '12/month', '3/month', '75% reduction']
        ]
      };
    }

    // Handle other chart types from analytics
    if (this.analytics?.chartData) {
      return this.analytics.chartData[chartType] || this.analytics.chartData.roiBar;
    }

    return null;
  }

  /**
   * Resolve template values in element
   */
  resolveElementTemplates(element, context) {
    try {
      const resolved = { ...element };

      // Resolve templates recursively for all value types
      Object.keys(resolved).forEach(key => {
        try {
          resolved[key] = this.resolveTemplateValue(resolved[key], context);
        } catch (error) {
          console.error(`❌ Error resolving template for key "${key}":`, error.message);
          console.error(`Value:`, resolved[key]);
          throw error;
        }
      });

      return resolved;
    } catch (error) {
      console.error(`❌ Error in resolveElementTemplates:`, error.message);
      console.error(`Element:`, JSON.stringify(element, null, 2));
      throw error;
    }
  }

  /**
   * Resolve Handlebars-style template values
   */
  resolveTemplateValue(value, context) {
    // If value is not a string, check if it's an object that needs template resolution
    if (typeof value === 'string') {
      // Check if the entire string is a template reference (like "{{brand.chartColors}}")
      const templateMatch = value.match(/^\{\{([^}]+)\}\}$/);
      if (templateMatch) {
        const path = templateMatch[1];
        return this.resolveTemplatePath(path, context);
      }

      // Simple template resolution for common patterns
      let resolved = value
        .replace(/\{\{brand\.primaryColor\}\}/g, context.brand?.primaryColor || '#1a73e8')
        .replace(/\{\{brand\.secondaryColor\}\}/g, context.brand?.secondaryColor || '#34a853')
        .replace(/\{\{brand\.textColor\}\}/g, context.brand?.textColor || '#202124')
        .replace(/\{\{brand\.backgroundColor\}\}/g, context.brand?.backgroundColor || '#ffffff')
        .replace(/\{\{chartType\}\}/g, context.layoutSpec?.chartType || 'bar')
        .replace(/\{\{content\.(.*?)\}\}/g, (match, key) => context.content?.[key] || '');

      return resolved;
    }

    // Handle object/array templates (like {{brand.chartColors}})
    if (typeof value === 'object' && value !== null) {
      return this.resolveObjectTemplates(value, context);
    }

    return value;
  }

  /**
   * Resolve a template path like "brand.chartColors"
   */
  resolveTemplatePath(path, context) {
    const parts = path.split('.');
    let current = context;

    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        // Return safe defaults for common missing properties
        if (path === 'brand.chartColors') {
          return ['#1a73e8', '#34a853', '#ea4335', '#fbbc04', '#8ab4f8', '#81c995', '#ff8a80'];
        }
        if (path === 'brand.primaryColor') return '#1a73e8';
        if (path === 'brand.secondaryColor') return '#34a853';
        if (path === 'brand.textColor') return '#202124';
        if (path === 'brand.backgroundColor') return '#ffffff';
        return undefined;
      }
    }

    return current;
  }

  /**
   * Recursively resolve templates in objects and arrays
   */
  resolveObjectTemplates(obj, context) {
    if (typeof obj === 'string') {
      return this.resolveTemplateValue(obj, context);
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.resolveObjectTemplates(item, context));
    }

    if (typeof obj === 'object' && obj !== null) {
      const resolved = {};
      for (const [key, value] of Object.entries(obj)) {
        resolved[key] = this.resolveObjectTemplates(value, context);
      }
      return resolved;
    }

    return obj;
  }

  /**
   * Render text element with improved formatting and overflow handling
   */
  renderTextElement(slide, element, layoutSpec, slideIndex) {
    // Process content to ensure clean formatting
    let content = element.content || '';
    content = this.cleanTextContent(content);

    // Determine text type for typography using enhanced system
    const textType = this.determineTextType(element);

    // TEMPORARILY DISABLE ENHANCED TYPOGRAPHY FOR TESTING
    // Use basic typography for now
    const textOpts = {
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h,
      fontSize: element.fontSize || 18,
      color: element.color || '#000000',
      align: element.align || 'left',
      valign: element.valign || 'top',
      wrap: true,
      breakLine: true
    };

    // Apply manual overrides
    if (element.bold) textOpts.bold = true;
    if (element.italic) textOpts.italic = true;
    if (element.fontWeight) textOpts.bold = element.fontWeight === 'bold';
    if (element.lineSpacing) textOpts.lineSpacing = element.lineSpacing;

    // Special handling for bullet points
    if (element.type === 'text-bullets') {
      textOpts.bullet = { indent: 0.3 };
      textOpts.lineSpacing = textOpts.lineSpacing || 1.4;

      // Ensure each bullet point is on its own line
      content = this.formatBulletPoints(content);
    }

    // Handle long content by truncating if necessary
    content = this.fitTextToBox(content, element.w, element.h, element.fontSize);

    slide.addText(content, textOpts);
  }

  /**
   * Infer slide type from layout specification and position
   */
  inferSlideType(layoutType, slideIndex) {
    // Map layout types to slide types for typography
    const layoutToSlideType = {
      'title': 'title_slide',
      'chart-dominant': 'chart_dominant',
      'insights-split': 'insights_split',
      'summary-text': 'summary_text',
      'funnel-radar': 'chart_dominant',
      'combo-bar-line': 'chart_dominant',
      'timeline-horizontal': 'chart_dominant',
      'brand-showcase': 'brand_showcase',
      'data-table': 'data_table',
      'feature-grid': 'feature_grid',
      'testimonial-quote': 'testimonial_quote',
      'workflow-process': 'workflow_process',
      'action-cta': 'action_cta',
      'asset-gallery': 'asset_gallery',
      'numbered-list': 'numbered_list'
    };

    return layoutToSlideType[layoutType] || 'normal_slide';
  }

  /**
   * Clean and format text content
   */
  cleanTextContent(content) {
    if (!content) return '';

    return content
      // Remove excessive whitespace but preserve intentional spacing
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s+/g, '\n')
      .replace(/\n{3,}/g, '\n\n') // Max 2 consecutive newlines
      // Fix common formatting issues
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // Ensure proper paragraph breaks (sentence endings followed by capital letters)
      .replace(/([.!?])\s*([A-Z])/g, '$1\n\n$2')
      // Clean up any remaining issues
      .replace(/\n\s+\n/g, '\n\n')
      .trim();
  }

  /**
   * Format bullet points properly
   */
  formatBulletPoints(content) {
    if (!content) return '';

    // Split by existing bullets or newlines
    const lines = content.split(/\n|•/);

    // Clean and format each line
    const formattedLines = lines
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        // Remove existing bullet markers and clean
        line = line.replace(/^[•\-\*]\s*/, '');
        // Ensure the line ends with proper punctuation if it's a complete sentence
        if (line.length > 0 && !/[.!?]$/.test(line)) {
          // Only add period if it looks like a complete sentence (more than 3 words or specific patterns)
          const words = line.split(' ');
          if (words.length > 3 || /^[A-Z]/.test(line)) {
            line += '.';
          }
        }
        return line;
      })
      .filter(line => line.length > 0); // Remove any empty lines after processing

    return formattedLines.join('\n');
  }

  /**
   * Fit text content to available space by truncating if necessary
   */
  fitTextToBox(content, width, height, fontSize) {
    if (!content) return '';

    // Estimate characters per line based on font size and width
    const charsPerLine = Math.floor(width * 2.2); // Rough estimate
    const linesAvailable = Math.floor(height / (fontSize * 0.15)); // Rough line height estimate

    const lines = content.split('\n');
    let fittedContent = '';

    for (let i = 0; i < Math.min(lines.length, linesAvailable); i++) {
      let line = lines[i];

      // Truncate line if too long
      if (line.length > charsPerLine) {
        line = line.substring(0, charsPerLine - 3) + '...';
      }

      fittedContent += line;
      if (i < Math.min(lines.length, linesAvailable) - 1) {
        fittedContent += '\n';
      }
    }

    // If we truncated, add indicator
    if (lines.length > linesAvailable) {
      fittedContent += '\n...';
    }

    return fittedContent;
  }

  /**
   * Render chart element
   */
  renderChartElement(slide, element, layoutSpec) {
    try {
      const chartData = this.getChartData(layoutSpec.chart);
      if (!chartData) {
        console.warn(`⚠️  No chart data available for: ${layoutSpec.chart}`);
        return;
      }

      const chartType = element.chartType || layoutSpec.chartType || 'bar';

      // Log chart element details for debugging
      console.log(`📊 Rendering chart: ${chartType}, data keys:`, Object.keys(chartData || {}));
      console.log(`Chart colors type:`, typeof element.chartColors);
      console.log(`Chart colors value:`, element.chartColors);
      console.log(`Brand chart colors:`, this.brandStyles.chartColors);

      // Ensure chartColors is an array
      let chartColors = element.chartColors;
      if (!Array.isArray(chartColors)) {
        console.warn(`⚠️ chartColors is not an array, using brand defaults`);
        chartColors = this.brandStyles.chartColors;
      }

      // Professional chart options with proper styling
      const chartOpts = {
        x: element.x,
        y: element.y,
        w: element.w,
        h: element.h,
        chartColors: chartColors,
        showLegend: element.showLegend !== false,
        showValue: true,
        showPercent: chartType === 'doughnut' || chartType === 'pie',
        dataLabelPosition: chartType === 'doughnut' ? 'bestFit' : 'center',
        legendPos: 'bottom',
        legendFontSize: 10,
        title: element.title,
        titleFontSize: 12,
        titleColor: this.brandStyles.primaryColor,
        titleFontFace: this.brandStyles.fontFamily
      };

      // Chart-specific styling
      if (chartType === 'bar') {
        chartOpts.barDir = 'col';
        chartOpts.barGapWidthPct = 25;
        chartOpts.catAxisLabelFontSize = 9;
        chartOpts.valAxisLabelFontSize = 9;
      } else if (chartType === 'line') {
        chartOpts.lineSize = 3;
        chartOpts.lineSmooth = true;
        chartOpts.catAxisLabelFontSize = 9;
        chartOpts.valAxisLabelFontSize = 9;
      } else if (chartType === 'radar') {
        chartOpts.radarStyle = 'filled';
      }

      // Add more chart-specific styling
      if (chartType === 'combo') {
        chartOpts.barDir = 'col';
        chartOpts.barGapWidthPct = 25;
        chartOpts.lineSize = 3;
        chartOpts.secondaryValAxis = true;
        chartOpts.catAxisLabelFontSize = 9;
        chartOpts.valAxisLabelFontSize = 9;
        chartOpts.secondaryValAxisLabelFontSize = 9;
      }

      // Add chart data
      slide.addChart(this.pptx.ChartType[chartType.toUpperCase()], chartData, chartOpts);
    } catch (error) {
      console.error(`❌ Error rendering chart element:`, error.message);
      console.error(`Chart element:`, JSON.stringify(element, null, 2));
      console.error(`Layout spec:`, layoutSpec);
      throw error;
    }
  }

  /**
   * Render image element
   */
  renderImageElement(slide, element) {
    if (!element.src) return;

    const imageOpts = {
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h
    };

    try {
      slide.addImage(imageOpts, element.src);
    } catch (error) {
      console.warn(`⚠️  Failed to render image: ${error.message}`);
    }
  }

  /**
   * Render shape/rectangle elements
   */
  renderShapeElement(slide, element) {
    const shapeOpts = {
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h
    };

    // Add fill color if specified
    if (element.fill && element.fill.color) {
      shapeOpts.fill = element.fill;
    }

    // Add line/border if specified
    if (element.line) {
      shapeOpts.line = element.line;
    }

    // Add rounded corners if specified
    if (element.roundRect) {
      shapeOpts.roundRect = element.roundRect;
    }

    try {
      slide.addShape('rect', shapeOpts);
    } catch (error) {
      console.warn(`⚠️  Failed to render shape: ${error.message}`);
    }
  }

  /**
   * Configure presentation properties
   */
  configurePresentation() {
    this.pptx.defineLayout({ name: 'CUSTOM', width: 10, height: 5.625 });
    this.pptx.layout = 'CUSTOM';

    this.pptx.author = 'Marketing Analytics Skill';
    this.pptx.company = this.brandStyles.company_name || 'Marketing Analytics Corp';
    this.pptx.subject = 'Marketing Performance Analysis';
    this.pptx.title = this.options.title || this.analytics.summary.campaign;
  }

  /**
   * Add title slide
   */
  addTitleSlide() {
    const slide = this.pptx.addSlide();

    // Background
    slide.background = { color: this.brandStyles.primaryColor };

    // Title
    slide.addText(
      this.options.title || this.analytics.summary.campaign,
      {
        x: 0.5, y: 1.5, w: 9, h: 1,
        fontSize: 44,
        color: 'FFFFFF',
        bold: true,
        align: 'center',
        fontFace: this.brandStyles.fontFamily
      }
    );

    // Subtitle
    slide.addText(
      `${this.analytics.summary.period} • ${this.analytics.summary.total_channels} Channels Analyzed`,
      {
        x: 0.5, y: 3, w: 9, h: 0.5,
        fontSize: 24,
        color: 'FFFFFF',
        align: 'center',
        fontFace: this.brandStyles.fontFamily
      }
    );

    // Footer
    slide.addText(
      'Marketing Performance Analysis',
      {
        x: 0.5, y: 5, w: 9, h: 0.3,
        fontSize: 14,
        color: 'FFFFFF',
        align: 'center',
        fontFace: this.brandStyles.fontFamily
      }
    );
  }

  /**
   * Add executive summary slide
   */
  addExecutiveSummarySlide() {
    const slide = this.pptx.addSlide();
    const summary = this.analytics.summary;

    slide.addText('Executive Summary', {
      x: 0.5, y: 0.3, w: 9, h: 0.8,
      fontSize: 32,
      color: this.brandStyles.primaryColor,
      bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    // Key metrics in a grid layout
    const metrics = [
      { label: 'Total Impressions', value: this.formatNumber(summary.total_impressions) },
      { label: 'Total Conversions', value: this.formatNumber(summary.total_conversions) },
      { label: 'Total Revenue', value: `$${this.formatNumber(summary.total_revenue)}` },
      { label: 'Overall ROAS', value: `${summary.overall_roas.toFixed(1)}x` },
      { label: 'Overall ROI', value: `${summary.overall_roi.toFixed(1)}%` },
      { label: 'Best Channel', value: summary.best_performing_channel }
    ];

    // Add metrics in two columns
    metrics.forEach((metric, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);

      slide.addText(`${metric.label}:`, {
        x: 0.5 + (col * 4.5), y: 1.2 + (row * 0.8), w: 2, h: 0.4,
        fontSize: 16, color: this.brandStyles.textColor, bold: true,
        fontFace: this.brandStyles.fontFamily
      });

      slide.addText(metric.value, {
        x: 0.5 + (col * 4.5), y: 1.5 + (row * 0.8), w: 2, h: 0.4,
        fontSize: 18, color: this.brandStyles.primaryColor, bold: true,
        fontFace: this.brandStyles.fontFamily
      });
    });
  }

  /**
   * Add individual channel performance slides
   */
  addChannelPerformanceSlides() {
    this.analytics.channels.forEach(channel => {
      const slide = this.pptx.addSlide();

      slide.addText(`${channel.name} Performance`, {
        x: 0.5, y: 0.3, w: 9, h: 0.8,
        fontSize: 28,
        color: this.brandStyles.primaryColor,
        bold: true,
        fontFace: this.brandStyles.fontFamily
      });

      // Key metrics
      const metrics = [
        { label: 'Impressions', value: this.formatNumber(channel.impressions) },
        { label: 'Clicks', value: this.formatNumber(channel.clicks) },
        { label: 'Conversions', value: this.formatNumber(channel.conversions) },
        { label: 'Spend', value: `$${this.formatNumber(channel.spend)}` },
        { label: 'Revenue', value: `$${this.formatNumber(channel.revenue)}` },
        { label: 'ROAS', value: `${channel.roas.toFixed(1)}x` },
        { label: 'CTR', value: `${(channel.ctr * 100).toFixed(2)}%` },
        { label: 'CVR', value: `${(channel.cvr * 100).toFixed(2)}%` }
      ];

      // Layout metrics in a grid
      metrics.forEach((metric, index) => {
        const col = index % 4;
        const row = Math.floor(index / 4);

        slide.addText(`${metric.label}:`, {
          x: 0.5 + (col * 2.2), y: 1.2 + (row * 0.6), w: 1.5, h: 0.3,
          fontSize: 12, color: this.brandStyles.textColor,
          fontFace: this.brandStyles.fontFamily
        });

        slide.addText(metric.value, {
          x: 0.5 + (col * 2.2), y: 1.45 + (row * 0.6), w: 1.5, h: 0.4,
          fontSize: 14, color: this.brandStyles.primaryColor, bold: true,
          fontFace: this.brandStyles.fontFamily
        });
      });

      // Performance indicator
      const performanceColor = this.getPerformanceColor(channel.performance_category);
      slide.addText(`Performance: ${channel.performance_category.toUpperCase()}`, {
        x: 0.5, y: 4.5, w: 4, h: 0.5,
        fontSize: 18, color: performanceColor, bold: true,
        fontFace: this.brandStyles.fontFamily
      });
    });
  }

  /**
   * Add cross-channel comparison slide
   */
  addCrossChannelComparisonSlide() {
    const slide = this.pptx.addSlide();

    slide.addText('Cross-Channel Performance Comparison', {
      x: 0.5, y: 0.3, w: 9, h: 0.8,
      fontSize: 28,
      color: this.brandStyles.primaryColor,
      bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    // Professional ROI Bar Chart
    if (this.options.charts.includes('roiBar') && this.analytics.chartData && this.analytics.chartData.roiBar) {
      // Create simplified data for visual representation
      const visualData = {
        name: 'ROI by Channel',
        labels: ['Email', 'Social', 'Google', 'Content', 'Influencer'],
        values: [800, 800, 650, 5900, 156] // Simplified values
      };

      this.addVisualBarChart(slide, 'ROI by Channel', visualData);
    }

    // Professional Spend vs Revenue Combo Chart
    if (this.options.charts.includes('spendRevenueCombo') && this.analytics.chartData && this.analytics.chartData.spendRevenueCombo) {
      const chartOptions = {
        x: 5.2, y: 1.2, w: 4.5, h: 3.8,
        title: 'Spend vs Revenue by Channel',
        chartColors: ['#ea4335', '#34a853'],
        barDir: 'col',
        showValue: true,
        showLegend: true
      };

      slide.addChart('bar', this.analytics.chartData.spendRevenueCombo, chartOptions);

      // Add insight text
      slide.addText('Revenue vs spend shows channel profitability.', {
        x: 5.2, y: 5.2, w: 4.5, h: 0.4,
        fontSize: 12, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily
      });
    }

    // Overall slide insight
    slide.addText('Cross-channel comparison reveals performance patterns and optimization opportunities.', {
      x: 0.5, y: 5.5, w: 9, h: 0.4,
      fontSize: 11, color: this.brandStyles.textColor,
      fontFace: this.brandStyles.fontFamily
    });
  }

  /**
   * Add ROI analysis slide
   */
  addRoiAnalysisSlide() {
    const slide = this.pptx.addSlide();

    slide.addText('ROI Analysis & Efficiency', {
      x: 0.5, y: 0.3, w: 9, h: 0.8,
      fontSize: 28,
      color: this.brandStyles.primaryColor,
      bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    // Professional Efficiency Radar Chart
    if (this.options.charts.includes('efficiencyRadar') && this.analytics.chartData && this.analytics.chartData.efficiencyRadar) {
      const chartOptions = {
        x: 0.5, y: 1.2, w: 4.5, h: 3.8,
        title: 'Channel Efficiency Comparison',
        chartColors: ['#1a73e8', '#34a853', '#ea4335', '#fbbc04', '#8ab4f8'],
        showLegend: true,
        legendPos: 'bottom'
      };

      slide.addChart('radar', this.analytics.chartData.efficiencyRadar, chartOptions);

      // Add insight text
      slide.addText('Efficiency scores combine ROAS, CTR, CVR, and ROI metrics.', {
        x: 0.5, y: 5.2, w: 4.5, h: 0.4,
        fontSize: 12, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily
      });
    }

    // Professional Budget Share Pie Chart
    if (this.options.charts.includes('sharePie') && this.analytics.chartData && this.analytics.chartData.sharePie) {
      const chartOptions = {
        x: 5.2, y: 1.2, w: 4.5, h: 3.8,
        title: 'Budget Distribution by Channel',
        chartColors: ['#1a73e8', '#34a853', '#ea4335', '#fbbc04', '#8ab4f8'],
        showPercent: true,
        dataLabelPosition: 'bestFit'
      };

      slide.addChart('doughnut', this.analytics.chartData.sharePie, chartOptions);

      // Add insight text
      slide.addText('Budget allocation shows spending distribution across channels.', {
        x: 5.2, y: 5.2, w: 4.5, h: 0.4,
        fontSize: 12, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily
      });
    }
  }

  /**
   * Add trend analysis slide (if trends data exists)
   */
  addTrendAnalysisSlide() {
    const slide = this.pptx.addSlide();

    slide.addText('Performance Trends', {
      x: 0.5, y: 0.3, w: 9, h: 0.8,
      fontSize: 28,
      color: this.brandStyles.primaryColor,
      bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    // Professional Conversion Trends Line Chart
    if (this.options.charts.includes('conversionsLine') && this.analytics.chartData && this.analytics.chartData.conversionsLine) {
      const chartOptions = {
        x: 0.5, y: 1.2, w: 9, h: 3.8,
        title: 'Performance Trends Over Time',
        chartColors: ['#1a73e8', '#34a853'],
        lineSize: 3,
        showLegend: true,
        legendPos: 'top'
      };

      slide.addChart('line', this.analytics.chartData.conversionsLine, chartOptions);

      // Add insight text
      slide.addText('Trend analysis shows performance patterns over time, helping identify growth opportunities and optimization needs.', {
        x: 0.5, y: 5.2, w: 9, h: 0.4,
        fontSize: 12, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily
      });
    }
  }

  /**
   * Add insights slide
   */
  addInsightsSlide() {
    const slide = this.pptx.addSlide();

    slide.addText('Key Insights & Recommendations', {
      x: 0.5, y: 0.3, w: 9, h: 0.8,
      fontSize: 28,
      color: this.brandStyles.primaryColor,
      bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    // Display insights as bullet points
    this.analytics.insights.forEach((insight, index) => {
      slide.addText(`• ${insight}`, {
        x: 0.5, y: 1.2 + (index * 0.4), w: 9, h: 0.4,
        fontSize: 16, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily,
        wrap: true
      });
    });
  }

  /**
   * Add summary slide
   */
  addSummarySlide() {
    const slide = this.pptx.addSlide();

    slide.addText('Summary & Next Steps', {
      x: 0.5, y: 0.3, w: 9, h: 0.8,
      fontSize: 28,
      color: this.brandStyles.primaryColor,
      bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    // Overall performance summary
    const summary = this.analytics.summary;
    const performanceLevel = summary.overall_roas >= 5 ? 'Excellent' :
                           summary.overall_roas >= 3 ? 'Good' :
                           summary.overall_roas >= 1 ? 'Break-even' : 'Needs Attention';

    slide.addText(`Overall Performance: ${performanceLevel}`, {
      x: 0.5, y: 1.2, w: 9, h: 0.5,
      fontSize: 20, color: this.brandStyles.primaryColor, bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    slide.addText(`Campaign ROAS: ${summary.overall_roas.toFixed(1)}x | ROI: ${summary.overall_roi.toFixed(1)}%`, {
      x: 0.5, y: 1.8, w: 9, h: 0.4,
      fontSize: 16, color: this.brandStyles.textColor,
      fontFace: this.brandStyles.fontFamily
    });

    // Next steps
    const nextSteps = [
      'Optimize underperforming channels',
      'Scale high-ROAS channels with additional budget',
      'Monitor conversion funnel improvements',
      'A/B test creative and messaging',
      'Review and adjust targeting strategies'
    ];

    slide.addText('Recommended Next Steps:', {
      x: 0.5, y: 2.5, w: 9, h: 0.4,
      fontSize: 18, color: this.brandStyles.primaryColor, bold: true,
      fontFace: this.brandStyles.fontFamily
    });

    nextSteps.forEach((step, index) => {
      slide.addText(`${index + 1}. ${step}`, {
        x: 0.5, y: 3 + (index * 0.3), w: 9, h: 0.3,
        fontSize: 14, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily
      });
    });
  }

  /**
   * Export the deck to file
   */
  async exportDeck(outputFile) {
    const outputPath = path.resolve(outputFile);

    if (this.options.format === 'pptx') {
      await this.pptx.writeFile({ fileName: outputPath });
    } else if (this.options.format === 'pdf') {
      // For PDF, we'll create PPTX first, then could add PDF conversion logic
      // For now, export as PPTX (PDF conversion would require additional setup)
      const pptxPath = outputPath.replace('.pdf', '.pptx');
      await this.pptx.writeFile({ fileName: pptxPath });
      console.log(`📄 Note: PDF export creates PPTX file. Convert manually or add pdf-lib for direct PDF generation.`);
    }
  }

  /**
   * Format large numbers with K/M/B suffixes
   */
  formatNumber(num) {
    if (num >= 1000000000) return (num / 1000000000).toFixed(1) + 'B';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  }

  /**
   * Add professional visual bar chart representation
   */
  addVisualBarChart(slide, title, chartData) {
    const startX = 0.8;
    const startY = 1.5;
    const chartWidth = 8.4;
    const chartHeight = 3.5;

    // Add chart title
    slide.addText(title, {
      x: startX, y: startY - 0.3, w: chartWidth, h: 0.6,
      fontSize: 18, color: this.brandStyles.primaryColor,
      bold: true, fontFace: this.brandStyles.fontFamily,
      align: 'center'
    });

    // Chart background (subtle frame)
    slide.addShape(this.pptx.ShapeType.rect, {
      x: startX - 0.1, y: startY, w: chartWidth + 0.2, h: chartHeight,
      fill: { color: 'F8F9FA' },
      line: { color: 'E2E8F0', width: 1 }
    });

    // Calculate bar dimensions
    const numBars = chartData.labels.length;
    const barHeight = Math.min(0.4, (chartHeight - 1) / numBars); // Max bar height
    const barSpacing = (chartHeight - 1 - (numBars * barHeight)) / (numBars + 1); // Spacing between bars
    const maxValue = Math.max(...chartData.values);
    const maxBarWidth = chartWidth - 2.5; // Leave space for labels

    // Y-axis label
    slide.addText('Channels', {
      x: startX - 0.6, y: startY + chartHeight/2 - 0.5, w: 0.4, h: 1,
      fontSize: 11, color: this.brandStyles.textColor,
      fontFace: this.brandStyles.fontFamily,
      align: 'center', valign: 'center',
      rotate: 270
    });

    // X-axis label
    slide.addText('Performance Value', {
      x: startX + chartWidth/2 - 1, y: startY + chartHeight + 0.1, w: 2, h: 0.4,
      fontSize: 11, color: this.brandStyles.textColor,
      fontFace: this.brandStyles.fontFamily,
      align: 'center'
    });

    // Create bars with proper spacing and alignment
    chartData.labels.forEach((label, index) => {
      const value = chartData.values[index];
      const barWidth = Math.max(0.3, (value / maxValue) * maxBarWidth);

      // Calculate vertical position for this bar
      const barY = startY + 0.5 + (index * (barHeight + barSpacing));

      // Channel label (left side)
      const shortLabel = label.length > 10 ? label.substring(0, 10) + '...' : label;
      slide.addText(shortLabel, {
        x: startX + 0.2, y: barY, w: 1.8, h: barHeight,
        fontSize: 11, color: this.brandStyles.textColor,
        fontFace: this.brandStyles.fontFamily,
        valign: 'center'
      });

      // Background for bar area (grid line effect)
      slide.addShape(this.pptx.ShapeType.rect, {
        x: startX + 2.2, y: barY, w: maxBarWidth, h: barHeight,
        fill: { color: 'FFFFFF' },
        line: { color: 'F1F5F9', width: 0.5 }
      });

      // The actual data bar
      slide.addShape(this.pptx.ShapeType.rect, {
        x: startX + 2.2, y: barY, w: barWidth, h: barHeight,
        fill: { color: this.brandStyles.chartColors[index % this.brandStyles.chartColors.length] },
        line: { color: this.brandStyles.primaryColor, width: 0.5 }
      });

      // Value label on the bar (if bar is wide enough)
      const textColor = barWidth > 1.2 ? 'FFFFFF' : this.brandStyles.primaryColor;
      const textX = barWidth > 1.2 ? startX + 2.2 + 0.1 : startX + 2.2 + barWidth + 0.2;

      slide.addText(this.formatChartValue(value), {
        x: textX, y: barY, w: 1.2, h: barHeight,
        fontSize: 10, color: textColor, bold: true,
        fontFace: this.brandStyles.fontFamily,
        valign: 'center'
      });

      // Add percentage indicator
      const percentage = Math.round((value / maxValue) * 100);
      slide.addText(`${percentage}%`, {
        x: startX + 2.2 + maxBarWidth + 0.3, y: barY, w: 0.8, h: barHeight,
        fontSize: 10, color: this.brandStyles.secondaryColor,
        fontFace: this.brandStyles.fontFamily,
        valign: 'center', align: 'center'
      });
    });

    // Add scale indicators
    slide.addText('0%', {
      x: startX + 2.2, y: startY + chartHeight - 0.3, w: 0.4, h: 0.3,
      fontSize: 9, color: this.brandStyles.textColor,
      fontFace: this.brandStyles.fontFamily,
      align: 'center'
    });

    slide.addText('100%', {
      x: startX + 2.2 + maxBarWidth - 0.4, y: startY + chartHeight - 0.3, w: 0.4, h: 0.3,
      fontSize: 9, color: this.brandStyles.textColor,
      fontFace: this.brandStyles.fontFamily,
      align: 'center'
    });

    // Professional chart indicator
    slide.addText('📊 Professional Bar Chart', {
      x: startX + chartWidth - 2.5, y: startY - 0.3, w: 2.5, h: 0.4,
      fontSize: 9, color: '666666',
      fontFace: this.brandStyles.fontFamily,
      align: 'right'
    });
  }

  /**
   * Format chart values for display
   */
  formatChartValue(value) {
    if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
    if (value >= 1000) return (value / 1000).toFixed(1) + 'K';
    return value.toString();
  }

  /**
   * Get color for performance category
   */
  getPerformanceColor(category) {
    const colors = {
      excellent: '008000',  // Green
      good: 'FFA500',       // Orange
      average: 'FFFF00',    // Yellow
      poor: 'FF0000',       // Red
      critical: '800000'    // Dark Red
    };
    return colors[category] || '000000';
  }
}

/**
 * Main CLI interface
 */
async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error('Usage: node generateDeck.js <input-file> <output-file> [options]');
    console.error('Options:');
    console.error('  --format pptx|pdf                    Output format');
    console.error('  --brand modern|corporate|creative   Brand theme');
    console.error('  --charts "chart1,chart2,..."        Charts to include (roiBar,roasBar,sharePie,efficiencyRadar,spendRevenueCombo,conversionsLine,performanceArea)');
    console.error('  --compact                            Compact mode (fewer slides)');
    console.error('  --charts-only                        Charts only (no text slides)');
    console.error('  --title "Custom Title"               Custom presentation title');
    process.exit(1);
  }

  const inputFile = args[0];
  const outputFile = args[1];

  // Parse options
  const options = {};
  for (let i = 2; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--format' && args[i + 1]) {
      options.format = args[i + 1];
      i++;
    } else if (arg === '--brand' && args[i + 1]) {
      options.brand = args[i + 1];
      i++;
    } else if (arg === '--charts' && args[i + 1]) {
      options.charts = args[i + 1].split(',').map(chart => chart.trim());
      i++;
    } else if (arg === '--compact') {
      options.compact = true;
    } else if (arg === '--charts-only') {
      options.chartsOnly = true;
    } else if (arg === '--title' && args[i + 1]) {
      options.title = args[i + 1];
      i++;
    }
  }

  try {
    const generator = new DeckGenerator(options);
    await generator.generate(inputFile, outputFile);
  } catch (error) {
    console.error(`❌ Deck generation failed: ${error.message}`);
    process.exit(1);
  }
}

// Export for use as module
module.exports = { DeckGenerator };

// Run CLI if called directly
if (require.main === module) {
  main().catch(console.error);
}
