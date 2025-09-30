#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

class ApiServer {
  constructor() {
    this.server = new Server(
      {
        name: 'api-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
  }

  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'http_request',
            description: 'Make an HTTP request to any URL',
            inputSchema: {
              type: 'object',
              properties: {
                url: {
                  type: 'string',
                  description: 'The URL to make the request to',
                },
                method: {
                  type: 'string',
                  enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
                  description: 'The HTTP method to use',
                  default: 'GET',
                },
                headers: {
                  type: 'object',
                  description: 'HTTP headers to include in the request',
                },
                body: {
                  type: 'string',
                  description: 'Request body for POST/PUT/PATCH requests',
                },
                timeout: {
                  type: 'number',
                  description: 'Request timeout in milliseconds',
                  default: 30000,
                },
              },
              required: ['url'],
            },
          },
          {
            name: 'get_json',
            description: 'Make a GET request and parse JSON response',
            inputSchema: {
              type: 'object',
              properties: {
                url: {
                  type: 'string',
                  description: 'The URL to fetch JSON from',
                },
                headers: {
                  type: 'object',
                  description: 'HTTP headers to include in the request',
                },
              },
              required: ['url'],
            },
          },
          {
            name: 'post_json',
            description: 'Make a POST request with JSON data',
            inputSchema: {
              type: 'object',
              properties: {
                url: {
                  type: 'string',
                  description: 'The URL to POST to',
                },
                data: {
                  type: 'object',
                  description: 'The JSON data to send',
                },
                headers: {
                  type: 'object',
                  description: 'HTTP headers to include in the request',
                },
              },
              required: ['url', 'data'],
            },
          },
          {
            name: 'fetch_weather',
            description: 'Get weather information for a location (example API integration)',
            inputSchema: {
              type: 'object',
              properties: {
                location: {
                  type: 'string',
                  description: 'The location to get weather for (city, country)',
                },
                api_key: {
                  type: 'string',
                  description: 'OpenWeatherMap API key (optional, uses demo data if not provided)',
                },
              },
              required: ['location'],
            },
          },
          {
            name: 'fetch_news',
            description: 'Fetch news articles (example API integration)',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query for news articles',
                },
                language: {
                  type: 'string',
                  description: 'Language code (e.g., en, es, fr)',
                  default: 'en',
                },
                count: {
                  type: 'number',
                  description: 'Number of articles to fetch',
                  default: 5,
                },
              },
              required: ['query'],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'http_request':
            return await this.httpRequest(args.url, args.method, args.headers, args.body, args.timeout);

          case 'get_json':
            return await this.getJson(args.url, args.headers);

          case 'post_json':
            return await this.postJson(args.url, args.data, args.headers);

          case 'fetch_weather':
            return await this.fetchWeather(args.location, args.api_key);

          case 'fetch_news':
            return await this.fetchNews(args.query, args.language, args.count);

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

  async httpRequest(url, method = 'GET', headers = {}, body = null, timeout = 30000) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const requestOptions = {
        method,
        headers: {
          'User-Agent': 'MCP-API-Server/1.0',
          ...headers,
        },
        signal: controller.signal,
      };

      if (body && ['POST', 'PUT', 'PATCH'].includes(method)) {
        requestOptions.body = body;
      }

      const response = await fetch(url, requestOptions);
      clearTimeout(timeoutId);

      const responseText = await response.text();
      let responseData;
      
      try {
        responseData = JSON.parse(responseText);
      } catch {
        responseData = responseText;
      }

      return {
        content: [
          {
            type: 'text',
            text: `HTTP ${method} ${url}\nStatus: ${response.status} ${response.statusText}\nHeaders: ${JSON.stringify(Object.fromEntries(response.headers), null, 2)}\n\nResponse:\n${JSON.stringify(responseData, null, 2)}`,
          },
        ],
      };
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error(`Request timeout after ${timeout}ms`);
      }
      throw new Error(`HTTP request failed: ${error.message}`);
    }
  }

  async getJson(url, headers = {}) {
    try {
      const response = await this.httpRequest(url, 'GET', {
        'Accept': 'application/json',
        ...headers,
      });

      return response;
    } catch (error) {
      throw new Error(`Failed to fetch JSON: ${error.message}`);
    }
  }

  async postJson(url, data, headers = {}) {
    try {
      const response = await this.httpRequest(url, 'POST', {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...headers,
      }, JSON.stringify(data));

      return response;
    } catch (error) {
      throw new Error(`Failed to POST JSON: ${error.message}`);
    }
  }

  async fetchWeather(location, apiKey = null) {
    try {
      if (!apiKey) {
        // Return mock weather data for demonstration
        return {
          content: [
            {
              type: 'text',
              text: `Weather for ${location} (demo data):\n\nTemperature: 22°C\nCondition: Partly Cloudy\nHumidity: 65%\nWind: 10 km/h\n\nNote: This is demo data. To get real weather data, provide an OpenWeatherMap API key.`,
            },
          ],
        };
      }

      const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${apiKey}&units=metric`;
      const response = await this.getJson(url);
      return response;
    } catch (error) {
      throw new Error(`Failed to fetch weather: ${error.message}`);
    }
  }

  async fetchNews(query, language = 'en', count = 5) {
    try {
      // This is a mock implementation - in a real scenario, you'd use a news API
      const mockNews = [
        {
          title: `Breaking: ${query} makes headlines`,
          description: `Latest developments in ${query} are capturing global attention.`,
          url: 'https://example.com/news/1',
          publishedAt: new Date().toISOString(),
        },
        {
          title: `Analysis: The impact of ${query}`,
          description: `Experts weigh in on the significance of recent ${query} developments.`,
          url: 'https://example.com/news/2',
          publishedAt: new Date(Date.now() - 3600000).toISOString(),
        },
      ].slice(0, count);

      return {
        content: [
          {
            type: 'text',
            text: `News articles about "${query}" (${language}):\n\n${mockNews.map((article, index) => 
              `${index + 1}. ${article.title}\n   ${article.description}\n   ${article.url}\n   ${article.publishedAt}\n`
            ).join('\n')}\n\nNote: This is demo data. To get real news, integrate with a news API like NewsAPI.`,
          },
        ],
      };
    } catch (error) {
      throw new Error(`Failed to fetch news: ${error.message}`);
    }
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('API MCP server running on stdio');
  }
}

const server = new ApiServer();
server.run().catch(console.error);
