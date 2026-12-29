// PM2: exactly 1 instance (account quota/blocked state is in-process).
// Oracle Always Free VM / Bryan bot:  pm2 start worker/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [{
    name: 'vidtao-worker',
    script: 'worker/vidtao-worker.mjs',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    max_memory_restart: '400M',
    env: { NODE_ENV: 'production' },
  }],
}
