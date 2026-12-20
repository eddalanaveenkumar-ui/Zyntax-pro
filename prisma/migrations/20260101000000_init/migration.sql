CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "definition" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id"),

    CONSTRAINT "Project_revision_positive"
      CHECK ("revision" > 0),

    CONSTRAINT "Project_definition_object"
      CHECK (jsonb_typeof("definition") = 'object')
);

CREATE INDEX "Project_updatedAt_idx"
ON "Project"("updatedAt");
