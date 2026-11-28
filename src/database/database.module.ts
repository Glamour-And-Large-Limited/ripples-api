import { Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { entities, migrations } from './data-source.js';

@Injectable()
class MigrationRunner implements OnModuleInit {
  private readonly logger = new Logger(MigrationRunner.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onModuleInit() {
    try {
      const applied = await this.dataSource.runMigrations();
      if (applied.length > 0) {
        this.logger.log(
          `Applied ${applied.map((migration) => migration.name).join(', ')}`,
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Schema migration failed. The API will keep serving the current schema. ${message}`,
      );
    }
  }
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.getOrThrow<string>('POSTGRES_HOST'),
        port: config.getOrThrow<number>('POSTGRES_PORT'),
        username: config.getOrThrow<string>('POSTGRES_USER'),
        password: config.getOrThrow<string>('POSTGRES_PASSWORD'),
        database: config.getOrThrow<string>('POSTGRES_DB'),
        ssl: config.getOrThrow<boolean>('POSTGRES_SSL')
          ? { rejectUnauthorized: false }
          : false,
        entities,
        migrations,
        migrationsRun: false,
        synchronize: false,
      }),
    }),
  ],
  providers: [MigrationRunner],
})
export class DatabaseModule {}
