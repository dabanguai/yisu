import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookModule } from '../book/book.module';
import { BookEntity, ChapterEntity } from '../book/entities/book.entity';
import { InspirationEntity } from './entities/inspiration.entity';
import { KindleController } from './kindle.controller';
import { LibraryController } from './library.controller';
import { InspirationAiService } from './services/inspiration-ai.service';
import { InspirationService } from './services/inspiration.service';
import { KindleService } from './services/kindle.service';
import { ResourceService } from './services/resource.service';
import { WebResourceService } from './services/web-resource.service';

@Module({
  imports: [BookModule, TypeOrmModule.forFeature([InspirationEntity, BookEntity, ChapterEntity])],
  controllers: [LibraryController, KindleController],
  providers: [
    ResourceService,
    InspirationService,
    InspirationAiService,
    WebResourceService,
    KindleService,
  ],
})
export class LibraryModule {}
