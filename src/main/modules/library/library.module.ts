import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookModule } from '../book/book.module';
import { BookEntity, ChapterEntity } from '../book/entities/book.entity';
import { BookListsController } from './book-lists.controller';
import { InspirationConversationEntity } from './entities/inspiration-conversation.entity';
import { InspirationEntity } from './entities/inspiration.entity';
import { KindleTransferEntity } from './entities/kindle-transfer.entity';
import { PendingBookEntity } from './entities/pending-book.entity';
import { KindleController } from './kindle.controller';
import { LibraryController } from './library.controller';
import { LocalBooksController } from './local-books.controller';
import { BookListsService } from './services/book-lists.service';
import { InspirationAiService } from './services/inspiration-ai.service';
import { InspirationConversationService } from './services/inspiration-conversation.service';
import { InspirationService } from './services/inspiration.service';
import { KindleService } from './services/kindle.service';
import { LocalBooksService } from './services/local-books.service';
import { ResourceService } from './services/resource.service';
import { WebResourceService } from './services/web-resource.service';
import { ZLibraryService } from './services/zlibrary.service';

@Module({
  imports: [
    BookModule,
    TypeOrmModule.forFeature([
      InspirationEntity,
      InspirationConversationEntity,
      BookEntity,
      ChapterEntity,
      PendingBookEntity,
      KindleTransferEntity,
    ]),
  ],
  controllers: [LibraryController, KindleController, LocalBooksController, BookListsController],
  providers: [
    ZLibraryService,
    BookListsService,
    LocalBooksService,
    ResourceService,
    InspirationService,
    InspirationAiService,
    InspirationConversationService,
    WebResourceService,
    KindleService,
  ],
})
export class LibraryModule {}
