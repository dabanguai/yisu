import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class Book extends Document {
  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  author: string;

  @Prop()
  category: string;

  @Prop()
  content: string;

  @Prop()
  shelfId: number;

  @Prop({ required: true })
  filePath: string;

  @Prop({ required: true, enum: ['epub', 'pdf', 'txt', 'mobi'] })
  fileType: string;

  @Prop()
  coverPath: string;

  @Prop({ default: 0 })
  openCount: number;

  @Prop({ default: 0 })
  totalDuration: number;

  @Prop({ default: 0 })
  lastPosition: number;

  @Prop({ default: Date.now })
  createdAd: Date;

  @Prop({ default: Date.now })
  lastOpened: Date;
}

@Schema()
export class Shelf extends Document {
  @Prop({ required: true })
  name: string;

  @Prop({ type: [{ type: String, ref: 'Book' }] })
  books: string[]; // 存储 Book 的 _id

  @Prop({ default: Date.now })
  createdAt: Date;

  @Prop({ default: Date.now })
  updatedAt: Date;
}

@Schema()
export class ReadingProgress extends Document {
  @Prop({ type: String, ref: 'Book', required: true })
  bookId: string;

  @Prop({ required: true, enum: ['char', 'percentage', 'page', 'cfi'] })
  positionType: string;

  @Prop({ required: true })
  positionValue: number;

  @Prop()
  chapterTitle: string;

  @Prop({ required: true, min: 0, max: 100 })
  progress: number;

  @Prop({ default: Date.now })
  lastRead: Date;

  @Prop({ default: 0 })
  duration: number;

  @Prop({ default: 'main' })
  deviceId: string;
}

@Schema()
export class Bookmark extends Document {
  @Prop({ type: String, ref: 'Book', required: true })
  bookId: string;

  @Prop({ required: true })
  position: string;

  @Prop()
  chapter: string;

  @Prop()
  note: string;

  @Prop({ default: Date.now })
  createdAt: Date;
}

export const BookSchema = SchemaFactory.createForClass(Book);
export const ShelfSchema = SchemaFactory.createForClass(Shelf);
export const ReadingProgressSchema = SchemaFactory.createForClass(ReadingProgress);
export const BookmarkSchema = SchemaFactory.createForClass(Bookmark);
