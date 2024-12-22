# Aegis

---

## Installation

### 1. Clone the Repository

```bash
git clone git@github.com:cedaesca/aegis.git
cd aegis
```

### 2. Install Dependencies

```bash
npm install
```

---

## Environment Setup

### 1. Create an Environment File

Duplicate the `.env.example` file and rename it to `.env`. Update the variables as needed:

```bash
cp .env.example .env
```

### 2. Example `.env` Configuration

```env
# APP
NODE_ENV=development
PORT=3000

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
```

---

## Running the Application Locally

### 1. Start Docker Services

Run the following command to start MySQL, Redis, and phpMyAdmin using the local profile:

```bash
docker compose --profile local up -d
```

### 2. Run the Application

Run the NestJS application locally:

```bash
npm run dev
```

### 3. Access the Services

- **Application**: [http://localhost:3000](http://localhost:3000)
- **phpMyAdmin**: [http://localhost:8080](http://localhost:8080)
- **MySQL**:
  - Host: `localhost`
  - Port: `3306`
  - User: `root`
  - Password: `root`
- **Redis**:
  - Host: `localhost`
  - Port: `6379`

---

## Shutting Down Services

To stop and remove all running containers:

```bash
docker compose down
```

---

## Additional Commands

### Rebuild the Application

If you make changes to the `Dockerfile`, rebuild the application image:

```bash
docker compose build
```

### Access MySQL CLI

```bash
docker exec -it aegis_mysql_db mysql -u root -p
```

### Access Redis CLI

```bash
docker exec -it aegis_redis_server redis-cli
```

---
