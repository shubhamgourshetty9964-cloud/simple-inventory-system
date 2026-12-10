/**
 * Vercel Serverless Entry Point
 * Exports the Express application without binding a local TCP port.
 */
const app = require('../server');

module.exports = app;
