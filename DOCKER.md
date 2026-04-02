# Docker Setup Guide

This guide explains how to run the chat application using Docker.

## Quick Start

### Start all services
```bash
docker-compose up --build
```

This command will:
- Build the FastAPI application Docker image
- Start PostgreSQL database
- Start Redis server
- Start the FastAPI application
- Automatically create database tables on first run

### Access the application
Open your browser to: `http://localhost:8000`

### Stop all services
```bash
docker-compose down
```

### Stop and remove all data (volumes)
```bash
docker-compose down -v
```

## Service Details

### Services Running

1. **FastAPI App** (`chat_app`)
   - Port: `8000`
   - URL: `http://localhost:8000`
   - Environment variables:
     - `DATABASE_URL`: Automatically set to connect to postgres service
     - `REDIS_URL`: Automatically set to connect to redis service

2. **PostgreSQL** (`chat_postgres`)
   - Port: `5432`
   - Database: `chatdb`
   - User: `chatuser`
   - Password: `chatpassword`
   - Data persisted in volume: `postgres_data`

3. **Redis** (`chat_redis`)
   - Port: `6379`
   - Data persisted in volume: `redis_data`
   - AOF (Append Only File) persistence enabled

### Network

All services run on a Docker bridge network (`chat_network`) and can communicate using service names:
- FastAPI app connects to `postgres:5432` and `redis:6379`

## Useful Commands

### View logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f app
docker-compose logs -f postgres
docker-compose logs -f redis
```

### Execute commands in containers
```bash
# Access PostgreSQL
docker-compose exec postgres psql -U chatuser -d chatdb

# Access Redis CLI
docker-compose exec redis redis-cli

# Access app container shell
docker-compose exec app /bin/bash
```

### Rebuild after code changes
```bash
# Rebuild and restart
docker-compose up --build

# Or rebuild specific service
docker-compose build app
docker-compose up -d app
```

### Scale the application (multiple instances)
```bash
# Run 3 instances of the app
docker-compose up --scale app=3

# Note: All instances will share the same PostgreSQL and Redis
# This demonstrates horizontal scaling with Redis pub/sub
```

## Troubleshooting

### Database connection errors
- Ensure PostgreSQL is healthy: `docker-compose ps`
- Check PostgreSQL logs: `docker-compose logs postgres`
- Verify environment variables: `docker-compose exec app env | grep DATABASE`

### Redis connection errors
- Ensure Redis is healthy: `docker-compose ps`
- Check Redis logs: `docker-compose logs redis`
- Test Redis connection: `docker-compose exec redis redis-cli ping`

### Application not starting
- Check app logs: `docker-compose logs app`
- Verify all dependencies are installed: `docker-compose exec app pip list`
- Ensure database tables are created (check logs for "Database initialized")

### Port conflicts
If ports 8000, 5432, or 6379 are already in use, modify `docker-compose.yml` to use different ports:
```yaml
ports:
  - "8001:8000"  # Use 8001 instead of 8000
```

## Development Workflow

### Making code changes
1. Edit code in `app/` directory
2. Rebuild the app service: `docker-compose build app`
3. Restart the app: `docker-compose restart app`

Or use volume mounting for live reload (requires modifying docker-compose.yml):
```yaml
app:
  volumes:
    - ./app:/app/app
```

## Production Considerations

For production deployment, consider:
- Using environment variables for sensitive data (passwords, etc.)
- Setting up proper SSL/TLS certificates
- Using managed database services (RDS, Cloud SQL, etc.)
- Implementing proper backup strategies
- Setting resource limits in docker-compose.yml
- Using Docker secrets for sensitive configuration

