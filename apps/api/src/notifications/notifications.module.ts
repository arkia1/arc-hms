import { Module } from '@nestjs/common';
import { ClinicModule } from '../clinic/clinic.module.js';
import { AuthEmailController } from './auth-email.controller.js';
import { EmailWorker } from './email-worker.js';
import { mailTransportProvider } from './mail-transport.js';
import { OutboxRepository } from './outbox.repository.js';

@Module({
  imports: [ClinicModule],
  controllers: [AuthEmailController],
  providers: [OutboxRepository, EmailWorker, mailTransportProvider],
  exports: [OutboxRepository],
})
export class NotificationsModule {}
