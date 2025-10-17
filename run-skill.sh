#!/bin/bash

# Marketing Deck Skill - Bash Wrapper
# Universal interface for AI agents to execute marketing deck generation
#
# Usage: ./run-skill.sh "command arguments"
# Example: ./run-skill.sh "generate deck from data.json --format pptx"

set -e  # Exit on any error

# Get the directory where this script is located
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SKILL_DIR"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if Node.js is available
check_nodejs() {
    if ! command -v node &> /dev/null; then
        log_error "Node.js is not installed or not in PATH"
        log_error "Please install Node.js 18+ from https://nodejs.org/"
        exit 1
    fi

    local node_version=$(node --version | sed 's/v//')
    local major_version=$(echo $node_version | cut -d. -f1)

    if [ "$major_version" -lt 18 ]; then
        log_error "Node.js version 18+ required. Current version: $node_version"
        exit 1
    fi
}

# Check if dependencies are installed
check_dependencies() {
    if [ ! -d "node_modules" ]; then
        log_warning "Dependencies not installed. Installing..."
        if ! npm install; then
            log_error "Failed to install dependencies"
            exit 1
        fi
        log_success "Dependencies installed successfully"
    fi
}

# Parse natural language commands
parse_command() {
    local input="$1"

    # Convert natural language to CLI commands
    case "$input" in
        *"generate deck from"*)
            # Extract file path and options
            local file_path=$(echo "$input" | sed -n 's/.*generate deck from \([^ ]*\).*/\1/p')
            local options=$(echo "$input" | sed 's/.*generate deck from [^ ]* //')

            if [ -z "$file_path" ]; then
                log_error "Could not parse file path from: $input"
                echo "Usage: generate deck from <file> [--format pptx|pdf] [--brand theme]"
                exit 1
            fi

            # Generate output filename
            local ext="pptx"
            if [[ "$options" == *"pdf"* ]]; then
                ext="pdf"
            fi
            local output_file="outputs/$(basename "$file_path" | sed 's/\.[^.]*$//')-deck.$ext"

            # Build CLI command
            echo "generate \"$file_path\" \"$output_file\" $options"
            ;;

        *"analyze data from"*|*"analyze"*)
            # Extract file path
            local file_path=$(echo "$input" | sed -n 's/.*analyze data from \([^ ]*\).*/\1/p')
            if [ -z "$file_path" ]; then
                file_path=$(echo "$input" | sed -n 's/.*analyze \([^ ]*\).*/\1/p')
            fi

            if [ -z "$file_path" ]; then
                log_error "Could not parse file path from: $input"
                echo "Usage: analyze data from <file>"
                exit 1
            fi

            echo "analyze \"$file_path\""
            ;;

        *"show info"*|*"help"*|*"--help"*)
            echo "info"
            ;;

        *"validate"*)
            # Extract file path
            local file_path=$(echo "$input" | sed -n 's/.*validate \([^ ]*\).*/\1/p')

            if [ -z "$file_path" ]; then
                log_error "Could not parse file path from: $input"
                echo "Usage: validate <file>"
                exit 1
            fi

            echo "validate \"$file_path\""
            ;;

        *)
            # Pass through as direct CLI command
            echo "$input"
            ;;
    esac
}

# Show skill information
show_skill_info() {
    echo
    log_info "Marketing Deck Skill v1.0.0"
    echo "Generate branded PPTX/PDF decks from cross-channel marketing analytics"
    echo
    echo "Available commands:"
    echo "  generate deck from <file> [--format pptx|pdf] [--brand theme]  - Generate presentation deck"
    echo "  analyze data from <file>                                         - Analyze marketing data"
    echo "  validate <file>                                                 - Validate input data"
    echo "  show info                                                       - Show skill information"
    echo
    echo "Examples:"
    echo "  ./run-skill.sh \"generate deck from data.json --format pptx --brand modern\""
    echo "  ./run-skill.sh \"analyze data from campaigns.csv\""
    echo
    echo "Direct CLI usage:"
    echo "  node scripts/cli.js generate data.json output.pptx --brand corporate"
    echo "  node scripts/cli.js analyze data.json --output analysis.json"
    echo
}

# Main execution
main() {
    local input_command="$1"

    # Show help if no command provided
    if [ -z "$input_command" ]; then
        show_skill_info
        exit 0
    fi

    log_info "Initializing Marketing Deck Skill..."

    # Pre-flight checks
    check_nodejs
    check_dependencies

    # Parse natural language command
    local cli_command=$(parse_command "$input_command")

    if [ -z "$cli_command" ]; then
        log_error "Could not parse command: $input_command"
        show_skill_info
        exit 1
    fi

    log_info "Executing: $cli_command"

    # Execute the CLI command
    if eval "node scripts/cli.js $cli_command"; then
        log_success "Command completed successfully"

        # Show output files if any were generated
        if [ -d "outputs" ] && [ "$(ls -A outputs 2>/dev/null)" ]; then
            log_info "Generated files:"
            ls -la outputs/ | grep -v "^total" | grep -v "^d" | while read -r line; do
                echo "  $line"
            done
        fi
    else
        local exit_code=$?
        log_error "Command failed with exit code: $exit_code"
        exit $exit_code
    fi
}

# Handle special commands
case "$1" in
    "--help"|"-h"|"help")
        show_skill_info
        exit 0
        ;;
    "info"|"show info")
        main "show info"
        ;;
    *)
        main "$1"
        ;;
esac
