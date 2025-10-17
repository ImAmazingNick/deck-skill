#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const _ = require('lodash');
const Papa = require('papaparse');

/**
 * Marketing Channel Analytics Processor
 * Calculates KPIs, insights, and performance metrics from cross-channel data
 */

class ChannelAnalyzer {
  constructor(data) {
    this.rawData = data;
    this.processedData = null;
    this.insights = [];
    this.metrics = {};
  }

  /**
   * Main analysis entry point
   */
  analyze() {
    try {
      this.validateData();
      this.processChannels();
      this.calculateOverallMetrics();
      this.generateInsights();
      this.rankChannels();
      this.prepareChartData();

      return {
        summary: this.metrics,
        channels: this.processedData,
        insights: this.insights,
        rankings: this.rankings,
        chartData: this.chartData
      };
    } catch (error) {
      throw new Error(`Analysis failed: ${error.message}`);
    }
  }

  /**
   * Validate input data structure
   */
  validateData() {
    if (!this.rawData) {
      throw new Error('No data provided for analysis');
    }

    if (!this.rawData.channels || !Array.isArray(this.rawData.channels)) {
      throw new Error('Data must contain a "channels" array');
    }

    if (this.rawData.channels.length === 0) {
      throw new Error('At least one channel must be provided');
    }

    // Validate required fields for each channel
    const requiredFields = ['name', 'impressions', 'clicks', 'conversions', 'spend'];
    this.rawData.channels.forEach((channel, index) => {
      const missing = requiredFields.filter(field => !channel.hasOwnProperty(field));
      if (missing.length > 0) {
        throw new Error(`Channel ${index + 1} (${channel.name || 'unnamed'}) missing required fields: ${missing.join(', ')}`);
      }
    });
  }

  /**
   * Process individual channel metrics
   */
  processChannels() {
    this.processedData = this.rawData.channels.map(channel => {
      const processed = { ...channel };

      // Calculate derived metrics
      processed.ctr = channel.impressions > 0 ? channel.clicks / channel.impressions : 0;
      processed.cvr = channel.clicks > 0 ? channel.conversions / channel.clicks : 0;
      processed.cpc = channel.clicks > 0 ? channel.spend / channel.clicks : 0;
      processed.cpa = channel.conversions > 0 ? channel.spend / channel.conversions : 0;
      processed.roas = channel.spend > 0 ? channel.revenue / channel.spend : 0;
      processed.roi = channel.spend > 0 ? ((channel.revenue - channel.spend) / channel.spend) * 100 : 0;

      // Calculate efficiency scores
      processed.efficiency_score = this.calculateEfficiencyScore(processed);

      // Add performance category
      processed.performance_category = this.categorizePerformance(processed);

      return processed;
    });
  }

  /**
   * Calculate overall campaign metrics
   */
  calculateOverallMetrics() {
    const channels = this.processedData;
    const total = {
      impressions: _.sumBy(channels, 'impressions'),
      clicks: _.sumBy(channels, 'clicks'),
      conversions: _.sumBy(channels, 'conversions'),
      spend: _.sumBy(channels, 'spend'),
      revenue: _.sumBy(channels, 'revenue')
    };

    this.metrics = {
      campaign: this.rawData.campaign || 'Marketing Campaign',
      period: this.rawData.period || 'Current Period',
      total_channels: channels.length,
      total_impressions: total.impressions,
      total_clicks: total.clicks,
      total_conversions: total.conversions,
      total_spend: total.spend,
      total_revenue: total.revenue,
      overall_ctr: total.impressions > 0 ? total.clicks / total.impressions : 0,
      overall_cvr: total.clicks > 0 ? total.conversions / total.clicks : 0,
      overall_roas: total.spend > 0 ? total.revenue / total.spend : 0,
      overall_roi: total.spend > 0 ? ((total.revenue - total.spend) / total.spend) * 100 : 0,
      avg_cpc: total.clicks > 0 ? total.spend / total.clicks : 0,
      avg_cpa: total.conversions > 0 ? total.spend / total.conversions : 0,
      best_performing_channel: this.findBestChannel('roas'),
      worst_performing_channel: this.findWorstChannel('roas'),
      spend_distribution: this.calculateSpendDistribution(),
      performance_distribution: this.calculatePerformanceDistribution()
    };
  }

  /**
   * Generate actionable insights
   */
  generateInsights() {
    const channels = this.processedData;
    const metrics = this.metrics;

    this.insights = [];

    // ROAS Insights
    const highRoasChannels = channels.filter(c => c.roas > 5);
    if (highRoasChannels.length > 0) {
      this.insights.push(`High-performing channels with ROAS > 5x: ${highRoasChannels.map(c => c.name).join(', ')}`);
    }

    const lowRoasChannels = channels.filter(c => c.roas < 2);
    if (lowRoasChannels.length > 0) {
      this.insights.push(`Underperforming channels with ROAS < 2x need optimization: ${lowRoasChannels.map(c => c.name).join(', ')}`);
    }

    // Spend Efficiency
    const spendEfficiency = channels.map(c => ({
      name: c.name,
      efficiency: c.efficiency_score,
      spend: c.spend
    })).sort((a, b) => b.efficiency - a.efficiency);

    if (spendEfficiency.length > 1) {
      this.insights.push(`Most efficient channel: ${spendEfficiency[0].name} (${spendEfficiency[0].efficiency.toFixed(1)} efficiency score)`);
    }

    // Overall Performance
    if (metrics.overall_roas >= 5) {
      this.insights.push(`Excellent overall ROAS of ${metrics.overall_roas.toFixed(1)}x - campaign is highly profitable`);
    } else if (metrics.overall_roas >= 3) {
      this.insights.push(`Good overall ROAS of ${metrics.overall_roas.toFixed(1)}x - campaign performing well`);
    } else if (metrics.overall_roas >= 1) {
      this.insights.push(`Break-even ROAS of ${metrics.overall_roas.toFixed(1)}x - consider optimization opportunities`);
    } else {
      this.insights.push(`Poor ROAS of ${metrics.overall_roas.toFixed(1)}x - immediate attention required`);
    }

    // Channel Balance
    const spendDistribution = metrics.spend_distribution;
    const mostSpent = Object.keys(spendDistribution).reduce((a, b) =>
      spendDistribution[a] > spendDistribution[b] ? a : b
    );

    this.insights.push(`${mostSpent} receives the largest budget allocation (${(spendDistribution[mostSpent] * 100).toFixed(1)}% of total spend)`);

    // Conversion Insights
    const bestConverting = _.maxBy(channels, 'cvr');
    const worstConverting = _.minBy(channels, 'cvr');

    if (bestConverting && worstConverting && bestConverting.cvr !== worstConverting.cvr) {
      this.insights.push(`Best conversion rate: ${bestConverting.name} (${(bestConverting.cvr * 100).toFixed(1)}%)`);
    }

    // Scale Recommendations
    const scalableChannels = channels.filter(c => c.roas > 3 && c.performance_category === 'excellent');
    if (scalableChannels.length > 0) {
      this.insights.push(`Consider scaling: ${scalableChannels.map(c => c.name).join(', ')} show strong performance and scaling potential`);
    }
  }

  /**
   * Rank channels by different metrics
   */
  rankChannels() {
    const channels = this.processedData;

    this.rankings = {
      by_roas: _.orderBy(channels, 'roas', 'desc').map(c => ({ name: c.name, roas: c.roas })),
      by_roi: _.orderBy(channels, 'roi', 'desc').map(c => ({ name: c.name, roi: c.roi })),
      by_efficiency: _.orderBy(channels, 'efficiency_score', 'desc').map(c => ({ name: c.name, efficiency: c.efficiency_score })),
      by_conversions: _.orderBy(channels, 'conversions', 'desc').map(c => ({ name: c.name, conversions: c.conversions })),
      by_spend: _.orderBy(channels, 'spend', 'desc').map(c => ({ name: c.name, spend: c.spend }))
    };
  }

  /**
   * Prepare chart-ready data arrays for PptxGenJS
   */
  prepareChartData() {
    this.chartData = {};

    // ROI Bar Chart Data
    this.chartData.roiBar = [{
      name: 'ROI by Channel',
      labels: this.processedData.map(c => c.name.length > 12 ? c.name.substring(0, 12) + '...' : c.name),
      values: this.processedData.map(c => Math.round(c.roi * 100) / 100)
    }];

    // ROAS Bar Chart Data
    this.chartData.roasBar = [{
      name: 'ROAS by Channel',
      labels: this.processedData.map(c => c.name.length > 12 ? c.name.substring(0, 12) + '...' : c.name),
      values: this.processedData.map(c => Math.round(c.roas * 100) / 100)
    }];

    // Budget Share Pie Chart Data
    this.chartData.sharePie = [{
      name: 'Budget Distribution',
      labels: this.processedData.map(c => c.name.length > 15 ? c.name.substring(0, 15) + '...' : c.name),
      values: this.processedData.map(c => Math.round(c.spend))
    }];

    // Efficiency Radar Chart Data
    this.chartData.efficiencyRadar = [{
      name: 'Channel Efficiency',
      labels: this.processedData.map(c => c.name.length > 10 ? c.name.substring(0, 10) + '...' : c.name),
      values: this.processedData.map(c => Math.round(c.efficiency_score))
    }];

    // Spend vs Revenue Combo Chart Data
    this.chartData.spendRevenueCombo = [
      {
        name: 'Spend',
        labels: this.processedData.map(c => c.name.length > 10 ? c.name.substring(0, 10) + '...' : c.name),
        values: this.processedData.map(c => Math.round(c.spend))
      },
      {
        name: 'Revenue',
        labels: this.processedData.map(c => c.name.length > 10 ? c.name.substring(0, 10) + '...' : c.name),
        values: this.processedData.map(c => Math.round(c.revenue))
      }
    ];

    // Conversion Trends Line Chart (if trends data exists)
    if (this.rawData.trends && this.rawData.trends.weekly_performance) {
      const trends = this.rawData.trends.weekly_performance;
      this.chartData.conversionsLine = [
        {
          name: 'Impressions',
          labels: trends.map(t => t.week),
          values: trends.map(t => t.impressions)
        },
        {
          name: 'Conversions',
          labels: trends.map(t => t.week),
          values: trends.map(t => t.conversions)
        }
      ];

      this.chartData.performanceArea = [
        {
          name: 'Impressions',
          labels: trends.map(t => t.week),
          values: trends.map(t => t.impressions)
        },
        {
          name: 'Conversions',
          labels: trends.map(t => t.week),
          values: trends.map(t => t.conversions)
        }
      ];
    } else {
      // Fallback: Create mock trend data based on overall metrics
      const periods = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      const totalImpressions = this.metrics.total_impressions;
      const totalConversions = this.metrics.total_conversions;

      this.chartData.conversionsLine = [
        {
          name: 'Impressions',
          labels: periods,
          values: periods.map((_, i) => Math.round(totalImpressions * (0.8 + i * 0.1) / 4))
        },
        {
          name: 'Conversions',
          labels: periods,
          values: periods.map((_, i) => Math.round(totalConversions * (0.8 + i * 0.1) / 4))
        }
      ];

      this.chartData.performanceArea = this.chartData.conversionsLine;
    }
  }

  /**
   * Calculate efficiency score (0-100 scale)
   */
  calculateEfficiencyScore(channel) {
    const weights = {
      roas: 0.4,
      ctr: 0.2,
      cvr: 0.3,
      roi: 0.1
    };

    const scores = {
      roas: Math.min(channel.roas / 10, 1) * 100, // Cap at 10x ROAS = 100 score
      ctr: Math.min(channel.ctr / 0.1, 1) * 100,  // Cap at 10% CTR = 100 score
      cvr: Math.min(channel.cvr / 0.2, 1) * 100,  // Cap at 20% CVR = 100 score
      roi: Math.min(channel.roi / 1000, 1) * 100  // Cap at 1000% ROI = 100 score
    };

    return Object.keys(weights).reduce((total, metric) => {
      return total + (scores[metric] * weights[metric]);
    }, 0);
  }

  /**
   * Categorize channel performance
   */
  categorizePerformance(channel) {
    const efficiency = channel.efficiency_score;

    if (efficiency >= 80) return 'excellent';
    if (efficiency >= 60) return 'good';
    if (efficiency >= 40) return 'average';
    if (efficiency >= 20) return 'poor';
    return 'critical';
  }

  /**
   * Find best performing channel by metric
   */
  findBestChannel(metric) {
    const best = _.maxBy(this.processedData, metric);
    return best ? best.name : 'N/A';
  }

  /**
   * Find worst performing channel by metric
   */
  findWorstChannel(metric) {
    const worst = _.minBy(this.processedData, metric);
    return worst ? worst.name : 'N/A';
  }

  /**
   * Calculate spend distribution by channel
   */
  calculateSpendDistribution() {
    const totalSpend = _.sumBy(this.processedData, 'spend');
    const distribution = {};

    this.processedData.forEach(channel => {
      distribution[channel.name] = totalSpend > 0 ? channel.spend / totalSpend : 0;
    });

    return distribution;
  }

  /**
   * Calculate performance distribution
   */
  calculatePerformanceDistribution() {
    const categories = _.countBy(this.processedData, 'performance_category');
    const total = this.processedData.length;

    return Object.keys(categories).reduce((dist, category) => {
      dist[category] = categories[category] / total;
      return dist;
    }, {});
  }
}

/**
 * Load data from file (JSON or CSV)
 */
function loadDataFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf8');

  if (ext === '.json') {
    return JSON.parse(content);
  } else if (ext === '.csv') {
    const parsed = Papa.parse(content, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true
    });

    if (parsed.errors.length > 0) {
      throw new Error(`CSV parsing error: ${parsed.errors[0].message}`);
    }

    return {
      campaign: 'CSV Import',
      period: 'Imported Data',
      channels: parsed.data.map(row => ({
        name: row.Channel || row.channel,
        platform: row.Platform || row.platform || 'Unknown',
        category: row.Category || row.category || 'Unknown',
        impressions: parseFloat(row.Impressions || row.impressions || 0),
        clicks: parseFloat(row.Clicks || row.clicks || 0),
        conversions: parseFloat(row.Conversions || row.conversions || 0),
        spend: parseFloat(row.Spend || row.spend || 0),
        revenue: parseFloat(row.Revenue || row.revenue || 0)
      }))
    };
  } else {
    throw new Error(`Unsupported file format: ${ext}. Use .json or .csv`);
  }
}

/**
 * Main CLI interface
 */
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: node analyzeChannels.js <input-file> [output-file]');
    process.exit(1);
  }

  const inputFile = args[0];
  const outputFile = args[1] || null;

  try {
    console.log(`Analyzing marketing data from: ${inputFile}`);
    const data = loadDataFromFile(inputFile);
    const analyzer = new ChannelAnalyzer(data);
    const results = analyzer.analyze();

    if (outputFile) {
      fs.writeFileSync(outputFile, JSON.stringify(results, null, 2));
      console.log(`Analysis results saved to: ${outputFile}`);
    } else {
      console.log(JSON.stringify(results, null, 2));
    }

    console.log(`✅ Analysis complete! Processed ${results.channels.length} channels.`);

  } catch (error) {
    console.error(`❌ Analysis failed: ${error.message}`);
    process.exit(1);
  }
}

// Export for use as module
module.exports = { ChannelAnalyzer, loadDataFromFile };

// Run CLI if called directly
if (require.main === module) {
  main();
}
