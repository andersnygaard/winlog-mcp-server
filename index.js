import { parseWindowsLogs } from './logParser.js';

/**
 * Display formatted Windows Event Logs
 */
async function displayLogs(logName = 'Application', maxEvents = 50, eventId = null, level = null) {
  try {
    console.log(`\n📋 Parsing Windows ${logName} Log (Last ${maxEvents} events)...\n`);
    
    const events = await parseWindowsLogs(logName, maxEvents, eventId, level);
    
    if (events.length === 0) {
      console.log('ℹ️  No events found matching the criteria.\n');
      return;
    }
    
    // Display events in a formatted way
    console.log(`Found ${events.length} event(s):\n`);
    console.log('═'.repeat(80));
    
    events.forEach((event, index) => {
      console.log(`\n[Event ${index + 1}]`);
      const timeStr = event.TimeCreated || 'N/A';
      console.log(`Time:      ${timeStr}`);
      console.log(`ID:        ${event.Id || 'N/A'}`);
      console.log(`Level:     ${event.LevelDisplayName || 'N/A'}`);
      console.log(`Provider:  ${event.ProviderName || 'N/A'}`);
      
      const message = event.Message || 'No message';
      const truncatedMessage = message.length > 200 ? message.substring(0, 200) + '...' : message;
      console.log(`Message:   ${truncatedMessage}`);
      console.log('-'.repeat(80));
    });
    
    console.log(`\n✅ Successfully parsed ${events.length} event(s) from ${logName} log\n`);
    
  } catch (error) {
    console.error('❌ Error parsing Windows logs:', error.message);
    
    if (error.message.includes('is not recognized as the name of a cmdlet')) {
      console.error('💡 Tip: Make sure you are running this on a Windows system with PowerShell available.');
    }
  }
}

// Main execution
async function main() {
  console.log('🔍 Windows Event Log Parser\n');
  console.log('='.repeat(80));
  
  // Example 1: Parse Application log
  await displayLogs('Application', 10);
  
  // Example 2: Parse System log
  await displayLogs('System', 10);
  
  // Example 3: Filter by level (Error events only)
  console.log('\n🔍 Searching for Error events in Application log...\n');
  await displayLogs('Application', 20, null, 'Error');
  
  console.log('='.repeat(80));
  console.log('\n✨ Log parsing complete!\n');
}

// Run the script
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
