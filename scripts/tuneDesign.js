#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { TypographyTuner } = require('./tuneTypography');

/**
 * Design Tuning Module for Marketing Deck Skill
 * Handles theme application, color harmony, visual enhancements, and typography
 */

class DesignTuner {
  constructor() {
    this.themes = null;
    this.assets = null;
    this.typographyTuner = new TypographyTuner();
    this.loadResources();
  }

  /**
   * Load themes and assets
   */
  loadResources() {
    try {
      const themesPath = path.join(__dirname, '../resources/templates/themes.json');
      this.themes = JSON.parse(fs.readFileSync(themesPath, 'utf8'));

      this.assets = {
        icons: path.join(__dirname, '../resources/assets/icons'),
        textures: path.join(__dirname, '../resources/assets/textures'),
        fonts: path.join(__dirname, '../resources/assets/fonts')
      };
    } catch (error) {
      console.warn('⚠️  Could not load design resources:', error.message);
    }
  }

  /**
   * Apply theme to a slide with all visual enhancements
   */
  applyTheme(slide, themeName, options = {}) {
    const theme = this.themes.themes[themeName] || this.themes.themes[this.themes.defaults.theme];

    if (!theme) {
      console.warn(`⚠️  Theme '${themeName}' not found, using default`);
      return;
    }

    console.log(`🎨 Applying ${theme.name} theme to slide`);

    // Apply background
    try {
      this.applyBackground(slide, theme);
    } catch (error) {
      console.error(`❌ Background application failed:`, error.message);
      throw error;
    }

    // Apply effects and textures
    try {
      this.applyEffects(slide, theme, options);
    } catch (error) {
      console.error(`❌ Effects application failed:`, error.message);
      throw error;
    }

    // Apply transitions
    try {
      this.applyTransitions(slide, theme);
    } catch (error) {
      console.error(`❌ Transitions application failed:`, error.message);
      throw error;
    }

    // Apply typography
    try {
      this.applyTypographyToSlide(slide, themeName, options);
    } catch (error) {
      console.error(`❌ Typography application failed:`, error.message);
      throw error;
    }

    return theme;
  }

  /**
   * Apply background styling (gradients, colors)
   */
  applyBackground(slide, theme) {
    const bg = theme.background;

    if (bg.type === 'gradient' && bg.stops) {
      // Create gradient background
      slide.background = {
        type: 'gradient',
        stops: bg.stops,
        angle: bg.angle || 90
      };
    } else if (bg.type === 'solid') {
      slide.background = { color: bg.color || theme.palette.secondary };
    } else {
      slide.background = { color: theme.palette.secondary };
    }
  }

  /**
   * Apply visual effects (shadows, textures, metallic accents)
   */
  applyEffects(slide, theme, options) {
    const effects = theme.effects;

    // Add texture overlay if enabled and texture path exists
    // TEMPORARILY DISABLED FOR TESTING
    /*
    if (effects.textures && options?.texturePath && typeof options.texturePath === 'string') {
      try {
        const fs = require('fs');
        if (fs.existsSync(options.texturePath)) {
          slide.addImage(options.texturePath, {
            x: 0, y: 0, w: 10, h: 7.5,
            opacity: effects.textureOpacity || 0.1
          });
        }
      } catch (error) {
        console.warn('⚠️  Could not add texture:', error.message);
      }
    }
    */

    // Add metallic accents if enabled
    if (effects && effects.metallicAccents && effects.metallicColor) {
      try {
        // Add subtle metallic border or accent
        slide.addShape('rect', {
          x: 0.1, y: 0.1, w: 9.8, h: 6.9,
          fill: { color: effects.metallicColor, transparency: 0.95 },
          line: { color: effects.metallicColor, width: 1 }
        });
      } catch (error) {
        console.warn('⚠️  Could not add metallic accents:', error.message);
      }
    }

    // Add glow effects for vibrant themes
    if (effects && effects.glowEffects && effects.glowColor) {
      try {
        // Add subtle glow using shape with transparency
        slide.addShape('rect', {
          x: 0, y: 0, w: 10, h: 7.5,
          fill: { color: effects.glowColor, transparency: 0.98 },
          line: { color: effects.glowColor, width: 0 }
        });
      } catch (error) {
        console.warn('⚠️  Could not add glow effects:', error.message);
      }
    }
  }

  /**
   * Apply slide transitions
   */
  applyTransitions(slide, theme) {
    if (theme.transitions) {
      slide.transition = {
        type: theme.transitions.type || 'fade',
        duration: theme.transitions.duration || 300
      };
    }
  }

  /**
   * Apply typography styling to text elements
   */
  applyTypography(textOptions, theme, textType = 'body') {
    const typography = theme.typography;
    const fonts = theme.fonts;

    return {
      ...textOptions,
      fontFace: fonts[textType] || fonts.body || 'Arial',
      fontSize: typography[`${textType}Size`] || typography.bodySize || 18,
      color: textOptions.color || theme.palette.text,
      charSpacing: typography.letterSpacing || 0,
      lineSpacing: typography.lineHeight || 1.2
    };
  }

  /**
   * Apply chart styling with theme colors
   */
  applyChartStyling(chartOptions, theme) {
    const chartStyling = theme.chartStyling;

    return {
      ...chartOptions,
      chartColors: chartStyling.colors,
      shadow: { opacity: chartStyling.shadowOpacity || 0.2 },
      gridLine: {
        color: chartStyling.gridLineColor || '#E5E7EB',
        style: 'solid',
        width: 1
      },
      dataLabelColor: chartStyling.dataLabelColor || '#FFFFFF'
    };
  }

  /**
   * Generate complementary colors for theme harmony
   */
  generateComplementaryColors(basePalette) {
    // Simple color harmony generation
    const palette = { ...basePalette };

    // Generate accent variations
    if (palette.accent) {
      palette.accentLight = this.lightenColor(palette.accent, 20);
      palette.accentDark = this.darkenColor(palette.accent, 20);
    }

    return palette;
  }

  /**
   * Lighten a color by percentage
   */
  lightenColor(color, percent) {
    // Simple color manipulation (would use tinycolor2 in production)
    const num = parseInt(color.replace("#", ""), 16);
    const amt = Math.round(2.55 * percent);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;

    return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
  }

  /**
   * Darken a color by percentage
   */
  darkenColor(color, percent) {
    return this.lightenColor(color, -percent);
  }

  /**
   * Get available themes
   */
  getAvailableThemes() {
    return Object.keys(this.themes.themes).map(key => ({
      name: key,
      displayName: this.themes.themes[key].name,
      description: this.themes.themes[key].description
    }));
  }

  /**
   * Validate theme exists
   */
  validateTheme(themeName) {
    return !!this.themes.themes[themeName];
  }

  /**
   * Get theme preview (text description for CLI)
   */
  getThemePreview(themeName) {
    const theme = this.themes.themes[themeName];
    if (!theme) return null;

    return {
      name: theme.name,
      description: theme.description,
      palette: theme.palette,
      fonts: theme.fonts,
      typography: theme.typography,
      effects: theme.effects,
      background: theme.background,
      transitions: theme.transitions
    };
  }

  /**
   * Apply typography to slide elements (enhanced method)
   */
  applyTypographyToSlide(slide, themeName, options = {}) {
    // Skip typography for new layouts since elements are processed individually
    // Typography is applied during element rendering, not slide-wide
    if (!slide.elements || !Array.isArray(slide.elements)) {
      return;
    }

    const slideType = options.slideType || 'normal_slide';
    const context = {
      slideType,
      themeName,
      containerWidth: options.containerWidth || 1920,
      outputFormat: options.outputFormat || 'presentation',
      contentDensity: options.contentDensity || 'normal',
      isHero: options.isHero || false
    };

    // Process each element in the slide
    slide.elements.forEach((element, index) => {
      if (element.type === 'text' || element.type === 'text-bullets') {
        const textType = this.inferTextType(element, index, slideType);
        this.typographyTuner.applyTypographyToElement(element, textType, context);
      }
    });

    // Store typography metadata on the slide
    slide._typography = {
      theme: themeName,
      slideType: slideType,
      applied: new Date().toISOString()
    };
  }

  /**
   * Infer text type from element properties and position
   */
  inferTextType(element, index, slideType) {
    // Check explicit content hints first
    if (element.content && typeof element.content === 'string') {
      const content = element.content.toLowerCase();

      // Title slide logic
      if (slideType === 'title_slide') {
        if (index === 0) return 'display';
        if (index === 1) return 'heading2';
        if (index === 2) return 'body_small';
      }

      // Size-based inference
      if (element.fontSize) {
        if (element.fontSize >= 40) return 'display';
        if (element.fontSize >= 32) return 'heading1';
        if (element.fontSize >= 24) return 'heading2';
        if (element.fontSize >= 20) return 'heading3';
        if (element.fontSize >= 18) return 'body_large';
        if (element.fontSize >= 16) return 'body';
        if (element.fontSize >= 14) return 'body_small';
        return 'caption';
      }

      // Position-based inference
      if (index === 0 && slideType !== 'title_slide') return 'heading1';
      if (element.type === 'text-bullets') return 'body';

      // Content-based inference
      if (content.length < 20) return 'heading3';
      if (content.length < 50) return 'heading2';
      if (content.includes('\n') || content.split('\n').length > 1) return 'body';
    }

    // Default fallbacks based on position
    if (index === 0) return 'heading1';
    if (index === 1) return 'body';
    return 'body_small';
  }

  /**
   * Get typography scale for a theme
   */
  getTypographyScale(themeName) {
    return this.typographyTuner.calculateScale(themeName);
  }

  /**
   * Generate complete typography specification for a slide
   */
  getSlideTypography(slideType, themeName, context = {}) {
    return this.typographyTuner.generateSlideTypography(slideType, themeName, context);
  }

  /**
   * Validate typography configuration
   */
  validateTypography() {
    return this.typographyTuner.validateTypography();
  }
}

module.exports = { DesignTuner };
