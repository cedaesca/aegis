import { Inject, Module, OnApplicationShutdown, Global } from '@nestjs/common';
import { REDIS_CLIENT_KEY } from './redis.constants';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT_KEY,
      useFactory: (configService: ConfigService) => {
        return new Redis({
          host: configService.get<string>('REDIS_HOST'),
          port: configService.get<number>('REDIS_PORT'),
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT_KEY],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT_KEY) private readonly redisClient: Redis) {}

  onApplicationShutdown() {
    this.redisClient.quit();
  }
}
