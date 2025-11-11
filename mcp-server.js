#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { parseWindowsLogs, listAvailableLogs } from './logParser.js';

class WindowsLogMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'windows-logs-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
          prompts: {},
        },
      }
    );

    this.setupHandlers();
    this.setupErrorHandling();
  }

  setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'list_windows_logs',
          description: 'List available Windows Event Log names (Application, System, Security, etc.)',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'get_windows_log_events',
          description: 'Retrieve events from a Windows Event Log. Supports filtering by event ID and level.',
          inputSchema: {
            type: 'object',
            properties: {
              logName: {
                type: 'string',
                description: 'Name of the Windows Event Log (e.g., "Application", "System", "Security")',
                default: 'Application',
              },
              maxEvents: {
                type: 'number',
                description: 'Maximum number of events to retrieve (default: 50)',
                default: 50,
              },
              eventId: {
                type: 'number',
                description: 'Optional: Filter by specific event ID',
              },
              level: {
                type: 'string',
                description: 'Optional: Filter by level ("Error", "Warning", "Information", "Critical")',
                enum: ['Error', 'Warning', 'Information', 'Critical'],
              },
            },
            required: ['logName'],
          },
        },
      ],
    }));

    // List available resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: 'windows-logs://logs/list',
          name: 'Available Windows Event Logs',
          description: 'List of all available Windows Event Log names',
          mimeType: 'application/json',
        },
        {
          uri: 'windows-logs://logs/Application',
          name: 'Application Log',
          description: 'Windows Application Event Log',
          mimeType: 'application/json',
        },
        {
          uri: 'windows-logs://logs/System',
          name: 'System Log',
          description: 'Windows System Event Log',
          mimeType: 'application/json',
        },
        {
          uri: 'windows-logs://logs/Security',
          name: 'Security Log',
          description: 'Windows Security Event Log',
          mimeType: 'application/json',
        },
      ],
    }));

    // Read resource
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      if (uri === 'windows-logs://logs/list') {
        const logs = await listAvailableLogs();
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(logs, null, 2),
            },
          ],
        };
      }

      // Parse log name from URI (windows-logs://logs/Application)
      const match = uri.match(/^windows-logs:\/\/logs\/(.+)$/);
      if (match) {
        const logName = match[1];
        const events = await parseWindowsLogs(logName, 50);
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(events, null, 2),
            },
          ],
        };
      }

      throw new Error(`Unknown resource URI: ${uri}`);
    });

    // List available prompts
    this.server.setRequestHandler(ListPromptsRequestSchema, async () => ({
      prompts: [
        {
          name: 'analyze_errors',
          title: 'Analyze Error Events',
          description: 'Analyze error events in a Windows Event Log. Helps identify patterns and critical issues.',
          arguments: [
            {
              name: 'logName',
              description: 'Name of the Windows Event Log to analyze (e.g., "Application", "System")',
              required: true,
            },
            {
              name: 'maxEvents',
              description: 'Maximum number of error events to analyze (default: 50)',
              required: false,
            },
          ],
        },
        {
          name: 'check_security_events',
          title: 'Check Security Events',
          description: 'Check for security-related events in the Security log. Useful for monitoring authentication and authorization events.',
          arguments: [
            {
              name: 'maxEvents',
              description: 'Maximum number of security events to retrieve (default: 50)',
              required: false,
            },
          ],
        },
        {
          name: 'summarize_log',
          title: 'Summarize Event Log',
          description: 'Get a summary of recent events in a Windows Event Log, including counts by level and provider.',
          arguments: [
            {
              name: 'logName',
              description: 'Name of the Windows Event Log to summarize (e.g., "Application", "System")',
              required: true,
            },
            {
              name: 'maxEvents',
              description: 'Maximum number of events to analyze for the summary (default: 100)',
              required: false,
            },
          ],
        },
        {
          name: 'find_event_by_id',
          title: 'Find Event by ID',
          description: 'Find and analyze a specific event by its ID in a Windows Event Log.',
          arguments: [
            {
              name: 'logName',
              description: 'Name of the Windows Event Log to search (e.g., "Application", "System")',
              required: true,
            },
            {
              name: 'eventId',
              description: 'The event ID to search for',
              required: true,
            },
            {
              name: 'maxEvents',
              description: 'Maximum number of matching events to retrieve (default: 10)',
              required: false,
            },
          ],
        },
        {
          name: 'investigate_system_issues',
          title: 'Investigate System Issues',
          description: 'Investigate system issues by analyzing error and warning events in the System log.',
          arguments: [
            {
              name: 'maxEvents',
              description: 'Maximum number of events to analyze (default: 50)',
              required: false,
            },
          ],
        },
      ],
    }));

    // Handle prompt requests
    this.server.setRequestHandler(GetPromptRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case 'analyze_errors': {
          const logName = args?.logName || 'Application';
          const maxEvents = args?.maxEvents || 50;
          return {
            description: `Analyze error events in the ${logName} log`,
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Please analyze the error events in the ${logName} Windows Event Log. Use the get_windows_log_events tool with logName="${logName}", level="Error", and maxEvents=${maxEvents}. 

After retrieving the events, provide:
1. A summary of the most common error types
2. The most frequent error providers
3. Any patterns or trends you notice
4. Recommendations for addressing critical issues
5. A prioritized list of the most important errors to investigate`,
                },
              },
            ],
          };
        }

        case 'check_security_events': {
          const maxEvents = args?.maxEvents || 50;
          return {
            description: 'Check for security-related events in the Security log',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Please check the Security Windows Event Log for recent security events. Use the get_windows_log_events tool with logName="Security" and maxEvents=${maxEvents}.

After retrieving the events, analyze:
1. Authentication events (logons, logoffs)
2. Authorization events (privilege use, access attempts)
3. Account management events (user creation, password changes)
4. Any suspicious or unusual activity
5. Failed authentication attempts that might indicate security concerns`,
                },
              },
            ],
          };
        }

        case 'summarize_log': {
          const logName = args?.logName || 'Application';
          const maxEvents = args?.maxEvents || 100;
          return {
            description: `Summarize events in the ${logName} log`,
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Please provide a summary of the ${logName} Windows Event Log. Use the get_windows_log_events tool with logName="${logName}" and maxEvents=${maxEvents}.

After retrieving the events, create a summary that includes:
1. Total number of events retrieved
2. Breakdown by event level (Critical, Error, Warning, Information)
3. Top 5 most active providers/sources
4. Time range of the events
5. Any notable patterns or trends
6. A brief overview of the log's health status`,
                },
              },
            ],
          };
        }

        case 'find_event_by_id': {
          const logName = args?.logName || 'Application';
          const eventId = args?.eventId;
          const maxEvents = args?.maxEvents || 10;
          
          if (!eventId) {
            throw new Error('eventId argument is required for find_event_by_id prompt');
          }

          return {
            description: `Find event ID ${eventId} in the ${logName} log`,
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Please find and analyze event ID ${eventId} in the ${logName} Windows Event Log. Use the get_windows_log_events tool with logName="${logName}", eventId=${eventId}, and maxEvents=${maxEvents}.

After retrieving the events, provide:
1. A description of what this event ID typically represents
2. The frequency of this event in the retrieved data
3. Details about each occurrence (time, provider, message)
4. Whether this event indicates a problem that needs attention
5. Recommended actions based on the event details`,
                },
              },
            ],
          };
        }

        case 'investigate_system_issues': {
          const maxEvents = args?.maxEvents || 50;
          return {
            description: 'Investigate system issues by analyzing System log errors and warnings',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Please investigate system issues by analyzing the System Windows Event Log. Use the get_windows_log_events tool with logName="System", level="Error", and maxEvents=${maxEvents} first to get errors, then check for warnings as well.

After retrieving the events, provide:
1. A prioritized list of system issues (most critical first)
2. Common error patterns and their likely causes
3. Hardware-related errors (disk, memory, network, etc.)
4. Service failures and their impact
5. Driver-related issues
6. Recommendations for resolving the identified issues`,
                },
              },
            ],
          };
        }

        default:
          throw new Error(`Unknown prompt: ${name}`);
      }
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'list_windows_logs': {
            const logs = await listAvailableLogs();
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(logs, null, 2),
                },
              ],
            };
          }

          case 'get_windows_log_events': {
            const { logName, maxEvents = 50, eventId, level } = args || {};
            const events = await parseWindowsLogs(logName, maxEvents, eventId, level);
            
            if (events.length === 0) {
              return {
                content: [
                  {
                    type: 'text',
                    text: `No events found in ${logName} log${eventId ? ` with event ID ${eventId}` : ''}${level ? ` with level ${level}` : ''}.`,
                  },
                ],
              };
            }

            // Format output nicely
            const formatted = events.map((event, index) => {
              return `[Event ${index + 1}]
Time:      ${event.TimeCreated || 'N/A'}
ID:        ${event.Id || 'N/A'}
Level:     ${event.LevelDisplayName || 'N/A'}
Provider:  ${event.ProviderName || 'N/A'}
Message:   ${event.Message || 'No message'}`;
            }).join('\n\n---\n\n');

            return {
              content: [
                {
                  type: 'text',
                  text: `Found ${events.length} event(s) from ${logName} log:\n\n${formatted}\n\nRaw JSON:\n${JSON.stringify(events, null, 2)}`,
                },
              ],
            };
          }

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
          isError: true,
        };
      }
    });
  }

  setupErrorHandling() {
    this.server.onerror = (error) => {
      console.error('[MCP Error]', error);
    };

    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Windows Logs MCP server running on stdio');
  }
}

const server = new WindowsLogMCPServer();
server.run().catch(console.error);

