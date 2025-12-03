import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Book,
  Bookmark,
  BookmarkSchema,
  BookSchema,
  ReadingProgress,
  ReadingProgressSchema,
  Shelf,
  ShelfSchema,
} from '../../schema/book.schema';
import { BookController } from './controller/book.controller';
import { ChapterController } from './controller/chapter.controller';
import { BookEntity, CategoryEntity, ChapterEntity, ProgressEntity } from './entities/book.entity';
import { BookService } from './services/book.service';
import { BookParserService } from './services/bookParser.service';
import { ChapterService } from './services/chapter.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BookEntity, ProgressEntity, CategoryEntity, ChapterEntity]),
    MongooseModule.forFeature([
      { name: Book.name, schema: BookSchema },
      { name: Shelf.name, schema: ShelfSchema },
      { name: ReadingProgress.name, schema: ReadingProgressSchema },
      { name: Bookmark.name, schema: BookmarkSchema },
    ]),
  ],
  controllers: [BookController, ChapterController],
  providers: [BookService, BookParserService, ChapterService],
  exports: [BookService],
})
export class BookModule {}
