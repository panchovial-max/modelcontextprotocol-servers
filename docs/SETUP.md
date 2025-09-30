# Setup Guide

This guide will help you set up and run the Model Context Protocol servers in this repository.

## Prerequisites

- Node.js 18.0.0 or higher
- npm or yarn package manager

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/panchovial-max/modelcontextprotocol-servers.git
   cd modelcontextprotocol-servers
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

## Running the Servers

### Individual Servers

Each server can be run independently:

```bash
# Filesystem server
npm run start:filesystem

# Memory server
npm run start:memory

# Database server
npm run start:database

# API server
npm run start:api
```

### Development Mode

For development with auto-restart:

```bash
npm run dev
```

## Server Details

### Filesystem Server
- **Purpose**: File and directory operations
- **Tools**: read_file, write_file, list_directory, create_directory, delete_file, file_exists
- **Usage**: Provides safe file system access for AI models

### Memory Server
- **Purpose**: Persistent memory storage
- **Tools**: store_memory, retrieve_memory, search_memory, list_memories, delete_memory, clear_memory
- **Usage**: Allows AI models to store and retrieve information across sessions

### Database Server
- **Purpose**: SQLite database operations
- **Tools**: execute_query, execute_command, list_tables, describe_table, create_table, insert_data
- **Usage**: Provides database access for AI models

### API Server
- **Purpose**: HTTP API integration
- **Tools**: http_request, get_json, post_json, fetch_weather, fetch_news
- **Usage**: Enables AI models to interact with external APIs

## Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
# Database configuration
DB_PATH=./servers/database/database.db

# API configuration
WEATHER_API_KEY=your_openweathermap_api_key
NEWS_API_KEY=your_news_api_key

# Server configuration
LOG_LEVEL=info
```

### Server Configuration

Each server can be configured by modifying the respective `index.js` file in the `servers/` directory.

## Testing

Run the test suite:

```bash
npm test
```

## Troubleshooting

### Common Issues

1. **Permission Errors**
   - Ensure the user has read/write permissions for the working directory
   - Check file system permissions for database and memory files

2. **Port Conflicts**
   - MCP servers use stdio transport by default
   - No port configuration needed

3. **Database Issues**
   - Ensure SQLite3 is properly installed
   - Check database file permissions

4. **Memory Issues**
   - Memory server creates a `memory.json` file
   - Ensure write permissions in the server directory

### Debug Mode

Enable debug logging by setting the environment variable:

```bash
DEBUG=mcp:* npm run start:filesystem
```

## Integration with AI Models

### Claude Desktop

Add to your Claude Desktop configuration:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": ["/path/to/modelcontextprotocol-servers/servers/filesystem/index.js"]
    },
    "memory": {
      "command": "node", 
      "args": ["/path/to/modelcontextprotocol-servers/servers/memory/index.js"]
    }
  }
}
```

### Other MCP Clients

Refer to the [MCP documentation](https://modelcontextprotocol.io/) for integration with other clients.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## Support

- Check the [Issues](https://github.com/panchovial-max/modelcontextprotocol-servers/issues) page
- Review the [MCP documentation](https://modelcontextprotocol.io/)
- Join the MCP community discussions
