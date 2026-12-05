import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookController } from './controller/book.controller';
import { CatalogController } from './controller/catalog.controller';
import { ChapterController } from './controller/chapter.controller';
import { ReaderController } from './controller/reader.controller';
import {
  BookEntity,
  CategoryEntity,
  ChapterEntity,
  ProgressEntity,
  ShelfEntity,
} from './entities/book.entity';
import { ReaderMarksEntity } from './entities/reader-marks.entity';
import { BookService } from './services/book.service';
import { BookParserService } from './services/bookParser.service';
import { CatalogService } from './services/catalog.service';
import { ChapterService } from './services/chapter.service';
import { ReaderService } from './services/reader.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BookEntity,
      ProgressEntity,
      CategoryEntity,
      ChapterEntity,
      ShelfEntity,
      ReaderMarksEntity,
    ]),
  ],
  controllers: [BookController, ChapterController, ReaderController, CatalogController],
  providers: [BookService, BookParserService, ChapterService, ReaderService, CatalogService],
  exports: [BookService],
})
export class BookModule {}
