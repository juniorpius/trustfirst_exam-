import { BadRequestException, Injectable, PipeTransform } from "@nestjs/common";

@Injectable()
export class PositiveIdPipe implements PipeTransform<number, number> {
  transform(value: number) {
    if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647)
      throw new BadRequestException(
        "Resource IDs must be integers between 1 and 2147483647.",
      );
    return value;
  }
}
