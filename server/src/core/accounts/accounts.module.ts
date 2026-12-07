import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database/database.module";
import { AccountsService } from "./accounts.service";
import { AccountsController } from "./accounts.controller";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AccountsController, UsersController],
  providers: [AccountsService, UsersService],
})
export class AccountsModule {}
