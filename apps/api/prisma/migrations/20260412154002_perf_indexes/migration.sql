-- CreateIndex
CREATE INDEX "Application_userId_createdAt_idx" ON "Application"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WebhookEvent_applicationId_source_eventType_createdAt_idx" ON "WebhookEvent"("applicationId", "source", "eventType", "createdAt" DESC);
