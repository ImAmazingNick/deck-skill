#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Typography Tuner - Advanced typography scaling and hierarchy system
 * Provides intelligent font sizing, spacing, and responsive typography
 */
class TypographyTuner {
  constructor() {
    this.typographyConfig = null;
    this.themeConfig = null;
    this.loadConfigurations();
  }

  /**
   * Load typography and theme configurations
   */
  loadConfigurations() {
    try {
      const typographyPath = path.join(__dirname, '../resources/templates/typography.json');
      this.typographyConfig = JSON.parse(fs.readFileSync(typographyPath, 'utf8'));

      const themesPath = path.join(__dirname, '../resources/templates/themes.json');
      this.themeConfig = JSON.parse(fs.readFileSync(themesPath, 'utf8'));

      console.log('✅ Typography configurations loaded successfully');
    } catch (error) {
      console.warn('⚠️  Could not load typography configurations:', error.message);
      this.fallbackConfig();
    }
  }

  /**
   * Fallback configuration if files cannot be loaded
   */
  fallbackConfig() {
    this.typographyConfig = {
      modular_scales: {
        major_third: {
          ratio: 1.25,
          base_size: 16,
          scale: [0.64, 0.8, 1.0, 1.25, 1.563, 1.953, 2.441, 3.052, 3.815, 4.768]
        }
      },
      typography_hierarchy: {
        display: { font_weight: 'bold', letter_spacing: -0.02, line_height: 1.1 },
        heading1: { font_weight: 'bold', letter_spacing: -0.01, line_height: 1.2 },
        heading2: { font_weight: 'semibold', letter_spacing: 0.0, line_height: 1.3 },
        heading3: { font_weight: 'medium', letter_spacing: 0.01, line_height: 1.4 },
        body_large: { font_weight: 'regular', letter_spacing: 0.01, line_height: 1.5 },
        body: { font_weight: 'regular', letter_spacing: 0.0, line_height: 1.6 },
        body_small: { font_weight: 'regular', letter_spacing: 0.01, line_height: 1.4 },
        caption: { font_weight: 'light', letter_spacing: 0.02, line_height: 1.3 }
      }
    };
  }

  /**
   * Calculate typography scale for a theme
   */
  calculateScale(themeName, baseSize = 16) {
    const theme = this.themeConfig?.themes?.[themeName] || this.themeConfig?.themes?.['bold-minimalist'];

    // Determine scale type based on theme characteristics
    let scaleType = 'major_third'; // default

    if (theme?.name?.toLowerCase().includes('metallic')) {
      scaleType = 'golden_ratio'; // More sophisticated for executive themes
    } else if (theme?.name?.toLowerCase().includes('retro')) {
      scaleType = 'perfect_fourth'; // Clean structure for vibrant themes
    }

    const scale = this.typographyConfig.modular_scales[scaleType];
    if (!scale) return this.generateFallbackScale(baseSize);

    return {
      type: scaleType,
      baseSize: baseSize,
      sizes: scale.scale.map(ratio => Math.round(ratio * baseSize)),
      ratio: scale.ratio,
      name: scale.name
    };
  }

  /**
   * Generate fallback scale if configuration fails
   */
  generateFallbackScale(baseSize) {
    const ratio = 1.25; // Major third
    const sizes = [];
    for (let i = -2; i <= 6; i++) {
      sizes.push(Math.round(baseSize * Math.pow(ratio, i)));
    }
    return {
      type: 'fallback',
      baseSize: baseSize,
      sizes: sizes,
      ratio: ratio,
      name: 'Fallback Scale'
    };
  }

  /**
   * Get typography specification for a text element
   */
  getTypographySpec(textType, context = {}) {
    const {
      slideType = 'normal_slide',
      contentDensity = 'normal',
      themeName = 'bold-minimalist',
      isHero = false
    } = context;

    const hierarchy = this.typographyConfig.typography_hierarchy[textType];
    if (!hierarchy) {
      console.warn(`⚠️  Unknown text type: ${textType}, using body`);
      return this.getTypographySpec('body', context);
    }

    // Get scale for the theme
    const scale = this.calculateScale(themeName);

    // Map text types to scale positions
    const scalePositions = {
      display: 8,     // Largest
      heading1: 6,    // Very large
      heading2: 5,    // Large
      heading3: 4,    // Medium-large
      body_large: 3,  // Medium
      body: 2,        // Base size
      body_small: 1,  // Small
      caption: 0      // Smallest
    };

    const baseSizeIndex = scalePositions[textType] || 2;
    let fontSize = scale.sizes[baseSizeIndex] || 16;

    // Apply contextual scaling
    const contextualScale = this.applyContextualScaling(textType, context);
    fontSize = Math.round(fontSize * contextualScale.sizeMultiplier);

    // Apply responsive scaling
    const responsiveScale = this.applyResponsiveScaling(fontSize, context);
    fontSize = Math.round(fontSize * responsiveScale);

    // Ensure accessibility minimums
    fontSize = this.ensureAccessibility(fontSize, textType);

    return {
      fontSize: fontSize,
      fontWeight: hierarchy.font_weight,
      letterSpacing: hierarchy.letter_spacing,
      lineHeight: hierarchy.line_height,
      maxLength: hierarchy.max_length,
      fontFamily: this.getFontFamily(textType, themeName),
      color: this.getTextColor(textType, themeName),
      scale: scale,
      responsive: responsiveScale,
      contextual: contextualScale
    };
  }

  /**
   * Apply contextual scaling based on slide type and content
   */
  applyContextualScaling(textType, context) {
    const { slideType, contentDensity } = context;

    let sizeMultiplier = 1.0;

    // Slide type adjustments
    const slideScaling = this.typographyConfig.contextual_scaling.slide_types[slideType];
    if (slideScaling) {
      const multiplierKey = textType + '_multiplier';
      sizeMultiplier *= slideScaling[multiplierKey] || 1.0;
    }

    // Content density adjustments
    const densityScaling = this.typographyConfig.contextual_scaling.content_density[contentDensity];
    if (densityScaling) {
      sizeMultiplier *= densityScaling.size_multiplier;
    }

    return {
      sizeMultiplier: sizeMultiplier,
      slideType: slideType,
      contentDensity: contentDensity
    };
  }

  /**
   * Apply responsive scaling based on viewport/container size
   */
  applyResponsiveScaling(baseSize, context) {
    const { containerWidth = 1920, outputFormat = 'presentation' } = context;

    // Find appropriate breakpoint
    const breakpoint = this.getBreakpoint(containerWidth, outputFormat);

    if (breakpoint) {
      return breakpoint.scale_factor;
    }

    return 1.0;
  }

  /**
   * Get appropriate breakpoint based on container width and format
   */
  getBreakpoint(containerWidth, outputFormat) {
    const breakpoints = this.typographyConfig.responsive_breakpoints;

    // Presentation format gets special treatment
    if (outputFormat === 'presentation') {
      return breakpoints.presentation;
    }

    // Find the appropriate breakpoint
    for (const [name, config] of Object.entries(breakpoints)) {
      if (containerWidth <= config.max_width) {
        return config;
      }
    }

    return breakpoints.desktop; // Default fallback
  }

  /**
   * Ensure typography meets accessibility requirements
   */
  ensureAccessibility(fontSize, textType) {
    const accessibility = this.typographyConfig.accessibility;
    const readableSizes = accessibility.readable_sizes;

    // Check minimum sizes
    if (['display', 'heading1', 'heading2', 'heading3'].includes(textType)) {
      return Math.max(fontSize, readableSizes.minimum_large);
    } else {
      return Math.max(fontSize, readableSizes.minimum_body);
    }
  }

  /**
   * Get appropriate font family for text type and theme
   */
  getFontFamily(textType, themeName) {
    const theme = this.themeConfig?.themes?.[themeName];
    if (theme?.fonts) {
      // Use theme-specific fonts if available
      if (['display', 'heading1', 'heading2'].includes(textType)) {
        return theme.fonts.header || theme.fonts.display;
      }
      return theme.fonts.body || theme.fonts.caption;
    }

    // Fall back to typography config font stacks
    const fontStacks = this.typographyConfig.font_stacks;
    if (['display', 'heading1', 'heading2', 'heading3'].includes(textType)) {
      return fontStacks.display.primary;
    }
    return fontStacks.body.primary;
  }

  /**
   * Get appropriate text color for text type and theme
   */
  getTextColor(textType, themeName) {
    const theme = this.themeConfig?.themes?.[themeName];
    if (!theme?.palette) return '#000000';

    // Color mapping based on text type
    switch (textType) {
      case 'display':
      case 'heading1':
        return theme.palette.primary || '#000000';
      case 'heading2':
      case 'heading3':
        return theme.palette.primary || '#1a202c';
      case 'body_large':
      case 'body':
      case 'body_small':
        return theme.palette.text || '#1a202c';
      case 'caption':
        return theme.palette.muted || '#6b7280';
      default:
        return theme.palette.text || '#1a202c';
    }
  }

  /**
   * Generate complete typography specification for a slide
   */
  generateSlideTypography(slideType, themeName, context = {}) {
    const textTypes = [
      'display', 'heading1', 'heading2', 'heading3',
      'body_large', 'body', 'body_small', 'caption'
    ];

    const typography = {};

    textTypes.forEach(textType => {
      typography[textType] = this.getTypographySpec(textType, {
        slideType,
        themeName,
        ...context
      });
    });

    return {
      slideType,
      themeName,
      scale: this.calculateScale(themeName),
      typography,
      context,
      generated: new Date().toISOString()
    };
  }

  /**
   * Apply typography to a layout element
   */
  applyTypographyToElement(element, textType, context = {}) {
    const spec = this.getTypographySpec(textType, context);

    // Apply typography properties to element
    element.fontSize = spec.fontSize;
    element.fontWeight = spec.fontWeight;
    element.letterSpacing = spec.letterSpacing;
    element.lineHeight = spec.lineHeight;
    element.fontFamily = spec.fontFamily;
    element.color = spec.color;

    // Add metadata for debugging/inspection
    element._typography = {
      textType,
      spec,
      applied: new Date().toISOString()
    };

    return element;
  }

  /**
   * Validate typography configuration
   */
  validateTypography() {
    const issues = [];

    // Check if configurations loaded
    if (!this.typographyConfig) {
      issues.push('Typography configuration not loaded');
    }

    if (!this.themeConfig) {
      issues.push('Theme configuration not loaded');
    }

    // Validate modular scales
    if (this.typographyConfig?.modular_scales) {
      for (const [scaleName, scale] of Object.entries(this.typographyConfig.modular_scales)) {
        if (!scale.ratio || !scale.scale || !Array.isArray(scale.scale)) {
          issues.push(`Invalid modular scale: ${scaleName}`);
        }
      }
    }

    // Validate typography hierarchy
    if (this.typographyConfig?.typography_hierarchy) {
      const requiredProps = ['font_weight', 'letter_spacing', 'line_height'];
      for (const [textType, config] of Object.entries(this.typographyConfig.typography_hierarchy)) {
        for (const prop of requiredProps) {
          if (!(prop in config)) {
            issues.push(`Missing ${prop} in ${textType} typography`);
          }
        }
      }
    }

    return {
      valid: issues.length === 0,
      issues: issues
    };
  }
}

module.exports = { TypographyTuner };
