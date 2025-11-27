# Use uv's ARM64 Python base image
FROM --platform=linux/arm64 ghcr.io/astral-sh/uv:python3.11-bookworm-slim

# Set working directory
WORKDIR /app

# Copy uv files
COPY pyproject.toml uv.lock ./ 
# Copy source code
COPY src/ ./src/

# Install Python dependencies
RUN uv sync --frozen --no-cache

# Expose port
EXPOSE 8080

# Run application
CMD ["uv", "run", "uvicorn", "src.strands_manager_agent:app", "--host", "0.0.0.0", "--port", "8080"]