import { Injectable } from '@nestjs/common';

@Injectable()
export class Entity2interface {
  public entityTransfer<T, U>(entity: T, goal: U, fields?: (keyof T)[]): U {
    if (fields && fields.length) {
      fields.forEach((key) => ((goal as any)[key] = (entity as any)[key]));
    } else {
      Object.assign(goal, entity);
    }
    return goal;
  }
}
