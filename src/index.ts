/**
 * VibeCycle Core - Main entry point
 * Graph-based dating application core system
 */

import { VibeCycleApp } from './VibeCycleApp';

// Export all public interfaces and classes
export * from './models';
export * from './services';
export * from './repositories';
export * from './api';

// Export main application class
export { VibeCycleApp } from './VibeCycleApp';

// Start the application if this file is run directly
if (require.main === module) {
  const app = new VibeCycleApp();
  app.start();
}