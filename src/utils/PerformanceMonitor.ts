/**
 * Performance monitoring utility for VibeCycle operations
 * Requirements: 8.1, 8.4 - performance monitoring for BFS operations and system performance
 */
export class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: Map<string, { count: number; totalTime: number; minTime: number; maxTime: number }> = new Map();
  private thresholds: Map<string, number> = new Map();

  private constructor() {
    // Set default performance thresholds (in milliseconds)
    this.thresholds.set('bfs_degrees_of_separation', 100); // Requirements 8.1 - 100ms for graphs up to 1000 users
    this.thresholds.set('bfs_trust_score_calculation', 200);
    this.thresholds.set('compatibility_calculation', 50);
    this.thresholds.set('matching_generation', 1000); // Requirements 8.4 - sub-second response times
  }

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  /**
   * Start timing an operation
   */
  startTiming(operationName: string): () => void {
    const startTime = Date.now();
    
    return () => {
      const endTime = Date.now();
      const executionTime = endTime - startTime;
      this.recordMetric(operationName, executionTime);
    };
  }

  /**
   * Record a performance metric
   */
  recordMetric(operationName: string, executionTimeMs: number): void {
    const existing = this.metrics.get(operationName) || {
      count: 0,
      totalTime: 0,
      minTime: Infinity,
      maxTime: 0
    };

    existing.count++;
    existing.totalTime += executionTimeMs;
    existing.minTime = Math.min(existing.minTime, executionTimeMs);
    existing.maxTime = Math.max(existing.maxTime, executionTimeMs);

    this.metrics.set(operationName, existing);

    // Check if operation exceeded threshold
    const threshold = this.thresholds.get(operationName);
    if (threshold && executionTimeMs > threshold) {
      console.warn(`Performance warning: ${operationName} took ${executionTimeMs}ms (threshold: ${threshold}ms)`);
    }
  }

  /**
   * Get performance metrics for all operations
   */
  getMetrics(): { [operationName: string]: { count: number; averageTimeMs: number; minTimeMs: number; maxTimeMs: number; totalTimeMs: number } } {
    const result: any = {};

    for (const [operationName, metrics] of this.metrics.entries()) {
      result[operationName] = {
        count: metrics.count,
        averageTimeMs: metrics.count > 0 ? metrics.totalTime / metrics.count : 0,
        minTimeMs: metrics.minTime === Infinity ? 0 : metrics.minTime,
        maxTimeMs: metrics.maxTime,
        totalTimeMs: metrics.totalTime
      };
    }

    return result;
  }

  /**
   * Get metrics for a specific operation
   */
  getOperationMetrics(operationName: string): { count: number; averageTimeMs: number; minTimeMs: number; maxTimeMs: number; totalTimeMs: number } | null {
    const metrics = this.metrics.get(operationName);
    if (!metrics) {
      return null;
    }

    return {
      count: metrics.count,
      averageTimeMs: metrics.count > 0 ? metrics.totalTime / metrics.count : 0,
      minTimeMs: metrics.minTime === Infinity ? 0 : metrics.minTime,
      maxTimeMs: metrics.maxTime,
      totalTimeMs: metrics.totalTime
    };
  }

  /**
   * Set performance threshold for an operation
   */
  setThreshold(operationName: string, thresholdMs: number): void {
    this.thresholds.set(operationName, thresholdMs);
  }

  /**
   * Get performance threshold for an operation
   */
  getThreshold(operationName: string): number | undefined {
    return this.thresholds.get(operationName);
  }

  /**
   * Check if any operations are consistently exceeding thresholds
   */
  getPerformanceAlerts(): Array<{ operation: string; averageTime: number; threshold: number; exceedancePercentage: number }> {
    const alerts: Array<{ operation: string; averageTime: number; threshold: number; exceedancePercentage: number }> = [];

    for (const [operationName, metrics] of this.metrics.entries()) {
      const threshold = this.thresholds.get(operationName);
      if (threshold && metrics.count > 0) {
        const averageTime = metrics.totalTime / metrics.count;
        if (averageTime > threshold) {
          const exceedancePercentage = ((averageTime - threshold) / threshold) * 100;
          alerts.push({
            operation: operationName,
            averageTime,
            threshold,
            exceedancePercentage
          });
        }
      }
    }

    return alerts.sort((a, b) => b.exceedancePercentage - a.exceedancePercentage);
  }

  /**
   * Clear all metrics
   */
  clearMetrics(): void {
    this.metrics.clear();
  }

  /**
   * Clear metrics for a specific operation
   */
  clearOperationMetrics(operationName: string): void {
    this.metrics.delete(operationName);
  }

  /**
   * Get a performance summary report
   */
  getPerformanceReport(): {
    totalOperations: number;
    operationsSummary: { [operationName: string]: { count: number; averageTimeMs: number } };
    alerts: Array<{ operation: string; averageTime: number; threshold: number; exceedancePercentage: number }>;
    recommendations: string[];
  } {
    const metrics = this.getMetrics();
    const alerts = this.getPerformanceAlerts();
    const recommendations: string[] = [];

    let totalOperations = 0;
    const operationsSummary: any = {};

    for (const [operationName, operationMetrics] of Object.entries(metrics)) {
      totalOperations += operationMetrics.count;
      operationsSummary[operationName] = {
        count: operationMetrics.count,
        averageTimeMs: operationMetrics.averageTimeMs
      };
    }

    // Generate recommendations based on performance data
    if (alerts.length > 0) {
      recommendations.push(`${alerts.length} operations are exceeding performance thresholds`);
      
      const slowestOperation = alerts[0];
      if (slowestOperation) {
        recommendations.push(`Consider optimizing ${slowestOperation.operation} (${slowestOperation.exceedancePercentage.toFixed(1)}% over threshold)`);
      }
    }

    const bfsMetrics = Object.entries(metrics).filter(([name]) => name.startsWith('bfs_'));
    if (bfsMetrics.length > 0) {
      const avgBfsTime = bfsMetrics.reduce((sum, [, m]) => sum + m.averageTimeMs, 0) / bfsMetrics.length;
      if (avgBfsTime > 50) {
        recommendations.push('Consider implementing graph caching to improve BFS performance');
      }
    }

    if (totalOperations > 1000) {
      recommendations.push('High operation volume detected - ensure caching is properly configured');
    }

    return {
      totalOperations,
      operationsSummary,
      alerts,
      recommendations
    };
  }
}