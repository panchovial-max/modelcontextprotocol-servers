#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { Database } from 'sqlite3';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class DatabaseServer {
  constructor() {
    this.server = new Server(
      {
        name: 'database-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.dbPath = path.join(__dirname, 'database.db');
    this.db = null;
    this.setupToolHandlers();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.db = new Database(this.dbPath, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async query(sql, params = []) {
    if (!this.db) {
      await this.connect();
    }

    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  async run(sql, params = []) {
    if (!this.db) {
      await this.connect();
    }

    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
      });
    });
  }

  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'execute_query',
            description: 'Execute a SELECT query and return results',
            inputSchema: {
              type: 'object',
              properties: {
                sql: {
                  type: 'string',
                  description: 'The SQL SELECT query to execute',
                },
                params: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Optional parameters for the query',
                },
              },
              required: ['sql'],
            },
          },
          {
            name: 'execute_command',
            description: 'Execute a non-SELECT SQL command (INSERT, UPDATE, DELETE, CREATE, etc.)',
            inputSchema: {
              type: 'object',
              properties: {
                sql: {
                  type: 'string',
                  description: 'The SQL command to execute',
                },
                params: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Optional parameters for the command',
                },
              },
              required: ['sql'],
            },
          },
          {
            name: 'list_tables',
            description: 'List all tables in the database',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'describe_table',
            description: 'Get the schema of a specific table',
            inputSchema: {
              type: 'object',
              properties: {
                table_name: {
                  type: 'string',
                  description: 'The name of the table to describe',
                },
              },
              required: ['table_name'],
            },
          },
          {
            name: 'create_table',
            description: 'Create a new table',
            inputSchema: {
              type: 'object',
              properties: {
                table_name: {
                  type: 'string',
                  description: 'The name of the table to create',
                },
                columns: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      type: { type: 'string' },
                      constraints: { type: 'string' },
                    },
                    required: ['name', 'type'],
                  },
                  description: 'Array of column definitions',
                },
              },
              required: ['table_name', 'columns'],
            },
          },
          {
            name: 'insert_data',
            description: 'Insert data into a table',
            inputSchema: {
              type: 'object',
              properties: {
                table_name: {
                  type: 'string',
                  description: 'The name of the table to insert into',
                },
                data: {
                  type: 'object',
                  description: 'The data to insert as key-value pairs',
                },
              },
              required: ['table_name', 'data'],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'execute_query':
            return await this.executeQuery(args.sql, args.params);

          case 'execute_command':
            return await this.executeCommand(args.sql, args.params);

          case 'list_tables':
            return await this.listTables();

          case 'describe_table':
            return await this.describeTable(args.table_name);

          case 'create_table':
            return await this.createTable(args.table_name, args.columns);

          case 'insert_data':
            return await this.insertData(args.table_name, args.data);

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`,
            },
          ],
        };
      }
    });
  }

  async executeQuery(sql, params = []) {
    try {
      const rows = await this.query(sql, params);
      const resultText = rows.length > 0 
        ? JSON.stringify(rows, null, 2)
        : 'No results found';

      return {
        content: [
          {
            type: 'text',
            text: `Query results:\n\n${resultText}`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Query failed: ${error.message}`);
    }
  }

  async executeCommand(sql, params = []) {
    try {
      const result = await this.run(sql, params);
      return {
        content: [
          {
            type: 'text',
            text: `Command executed successfully. Last ID: ${result.lastID}, Changes: ${result.changes}`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Command failed: ${error.message}`);
    }
  }

  async listTables() {
    try {
      const rows = await this.query(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name NOT LIKE 'sqlite_%'
        ORDER BY name
      `);
      
      const tableNames = rows.map(row => row.name);
      const resultText = tableNames.length > 0 
        ? tableNames.join('\n')
        : 'No tables found';

      return {
        content: [
          {
            type: 'text',
            text: `Tables in database:\n\n${resultText}`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Failed to list tables: ${error.message}`);
    }
  }

  async describeTable(tableName) {
    try {
      const rows = await this.query(`PRAGMA table_info(${tableName})`);
      
      if (rows.length === 0) {
        return {
          content: [
            {
              type: 'text',
              text: `Table "${tableName}" not found`,
            },
          ],
        };
      }

      const schema = rows.map(row => 
        `${row.name} (${row.type})${row.notnull ? ' NOT NULL' : ''}${row.pk ? ' PRIMARY KEY' : ''}`
      ).join('\n');

      return {
        content: [
          {
            type: 'text',
            text: `Schema for table "${tableName}":\n\n${schema}`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Failed to describe table: ${error.message}`);
    }
  }

  async createTable(tableName, columns) {
    try {
      const columnDefs = columns.map(col => {
        let def = `${col.name} ${col.type}`;
        if (col.constraints) {
          def += ` ${col.constraints}`;
        }
        return def;
      }).join(', ');

      const sql = `CREATE TABLE IF NOT EXISTS ${tableName} (${columnDefs})`;
      await this.run(sql);

      return {
        content: [
          {
            type: 'text',
            text: `Table "${tableName}" created successfully`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Failed to create table: ${error.message}`);
    }
  }

  async insertData(tableName, data) {
    try {
      const columns = Object.keys(data);
      const values = Object.values(data);
      const placeholders = columns.map(() => '?').join(', ');

      const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
      const result = await this.run(sql, values);

      return {
        content: [
          {
            type: 'text',
            text: `Data inserted into "${tableName}" successfully. Row ID: ${result.lastID}`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Failed to insert data: ${error.message}`);
    }
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Database MCP server running on stdio');
  }
}

const server = new DatabaseServer();
server.run().catch(console.error);
