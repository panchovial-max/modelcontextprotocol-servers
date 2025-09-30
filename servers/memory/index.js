#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class MemoryServer {
  constructor() {
    this.server = new Server(
      {
        name: 'memory-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.memoryFile = path.join(__dirname, 'memory.json');
    this.memory = new Map();
    this.loadMemory();
    this.setupToolHandlers();
  }

  async loadMemory() {
    try {
      const data = await fs.readFile(this.memoryFile, 'utf-8');
      const memoryData = JSON.parse(data);
      this.memory = new Map(Object.entries(memoryData));
    } catch (error) {
      // File doesn't exist or is invalid, start with empty memory
      this.memory = new Map();
    }
  }

  async saveMemory() {
    try {
      const memoryData = Object.fromEntries(this.memory);
      await fs.writeFile(this.memoryFile, JSON.stringify(memoryData, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save memory:', error);
    }
  }

  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'store_memory',
            description: 'Store information in persistent memory',
            inputSchema: {
              type: 'object',
              properties: {
                key: {
                  type: 'string',
                  description: 'The key to store the information under',
                },
                value: {
                  type: 'string',
                  description: 'The information to store',
                },
                tags: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Optional tags to categorize the memory',
                },
              },
              required: ['key', 'value'],
            },
          },
          {
            name: 'retrieve_memory',
            description: 'Retrieve information from memory by key',
            inputSchema: {
              type: 'object',
              properties: {
                key: {
                  type: 'string',
                  description: 'The key to retrieve information for',
                },
              },
              required: ['key'],
            },
          },
          {
            name: 'search_memory',
            description: 'Search for memories by content or tags',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'The search query',
                },
                tags: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Optional tags to filter by',
                },
              },
              required: ['query'],
            },
          },
          {
            name: 'list_memories',
            description: 'List all memory keys and their tags',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Maximum number of memories to return',
                },
              },
            },
          },
          {
            name: 'delete_memory',
            description: 'Delete a memory by key',
            inputSchema: {
              type: 'object',
              properties: {
                key: {
                  type: 'string',
                  description: 'The key of the memory to delete',
                },
              },
              required: ['key'],
            },
          },
          {
            name: 'clear_memory',
            description: 'Clear all memories',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'store_memory':
            return await this.storeMemory(args.key, args.value, args.tags);

          case 'retrieve_memory':
            return await this.retrieveMemory(args.key);

          case 'search_memory':
            return await this.searchMemory(args.query, args.tags);

          case 'list_memories':
            return await this.listMemories(args.limit);

          case 'delete_memory':
            return await this.deleteMemory(args.key);

          case 'clear_memory':
            return await this.clearMemory();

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

  async storeMemory(key, value, tags = []) {
    const memoryEntry = {
      value,
      tags,
      timestamp: new Date().toISOString(),
    };
    
    this.memory.set(key, memoryEntry);
    await this.saveMemory();

    return {
      content: [
        {
          type: 'text',
          text: `Stored memory with key "${key}" and tags: ${tags.join(', ')}`,
        },
      ],
    };
  }

  async retrieveMemory(key) {
    const memoryEntry = this.memory.get(key);
    
    if (!memoryEntry) {
      return {
        content: [
          {
            type: 'text',
            text: `No memory found for key "${key}"`,
          },
        ],
      };
    }

    return {
      content: [
        {
          type: 'text',
          text: `Memory for key "${key}":\n\nValue: ${memoryEntry.value}\nTags: ${memoryEntry.tags.join(', ')}\nStored: ${memoryEntry.timestamp}`,
        },
      ],
    };
  }

  async searchMemory(query, tags = []) {
    const results = [];
    const queryLower = query.toLowerCase();

    for (const [key, entry] of this.memory.entries()) {
      const matchesContent = entry.value.toLowerCase().includes(queryLower);
      const matchesTags = tags.length === 0 || tags.some(tag => 
        entry.tags.some(entryTag => entryTag.toLowerCase().includes(tag.toLowerCase()))
      );

      if (matchesContent || matchesTags) {
        results.push({
          key,
          value: entry.value,
          tags: entry.tags,
          timestamp: entry.timestamp,
        });
      }
    }

    if (results.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: `No memories found matching query "${query}"`,
          },
        ],
      };
    }

    const resultText = results.map(result => 
      `Key: ${result.key}\nValue: ${result.value}\nTags: ${result.tags.join(', ')}\nStored: ${result.timestamp}\n`
    ).join('\n---\n\n');

    return {
      content: [
        {
          type: 'text',
          text: `Found ${results.length} memories matching "${query}":\n\n${resultText}`,
        },
      ],
    };
  }

  async listMemories(limit = 50) {
    const entries = Array.from(this.memory.entries()).slice(0, limit);
    
    if (entries.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'No memories stored',
          },
        ],
      };
    }

    const listText = entries.map(([key, entry]) => 
      `Key: ${key}\nTags: ${entry.tags.join(', ')}\nStored: ${entry.timestamp}`
    ).join('\n\n');

    return {
      content: [
        {
          type: 'text',
          text: `Memory entries (${entries.length} of ${this.memory.size}):\n\n${listText}`,
        },
      ],
    };
  }

  async deleteMemory(key) {
    if (!this.memory.has(key)) {
      return {
        content: [
          {
            type: 'text',
            text: `No memory found for key "${key}"`,
          },
        ],
      };
    }

    this.memory.delete(key);
    await this.saveMemory();

    return {
      content: [
        {
          type: 'text',
          text: `Deleted memory with key "${key}"`,
        },
      ],
    };
  }

  async clearMemory() {
    const count = this.memory.size;
    this.memory.clear();
    await this.saveMemory();

    return {
      content: [
        {
          type: 'text',
          text: `Cleared ${count} memories`,
        },
      ],
    };
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Memory MCP server running on stdio');
  }
}

const server = new MemoryServer();
server.run().catch(console.error);
