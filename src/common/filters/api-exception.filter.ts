import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { Response } from "express";

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);
  catch(exception: unknown, host: ArgumentsHost) {
    let status = 500;
    let message: string | string[] = "An unexpected error occurred.";
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message =
        typeof body === "string"
          ? body
          : ((body as { message?: string | string[] }).message ??
            exception.message);
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const errors: Record<string, [number, string]> = {
        P2002: [409, "A record with these unique details already exists."],
        P2003: [
          409,
          "This record is connected to other records and cannot be changed or deleted.",
        ],
        P2004: [400, "The operation violates a database constraint."],
        P2025: [404, "Record not found."],
        P2028: [
          409,
          "The database transaction could not complete in time. Refresh the record and try again.",
        ],
        P2034: [
          409,
          "A concurrent update occurred. Refresh the record and try again.",
        ],
      };
      [status, message] = errors[exception.code] ?? [500, message];
    }
    // Do not log request bodies, tokens, connection strings, or raw database errors.
    if (status >= 500)
      this.logger.error("Request failed with an internal error.");
    const error = (HttpStatus[status] ?? "INTERNAL_SERVER_ERROR")
      .toLowerCase()
      .split("_")
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(" ");
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ statusCode: status, message, error });
  }
}
