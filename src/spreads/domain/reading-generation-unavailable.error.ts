export class ReadingGenerationUnavailableError extends Error {
  constructor() {
    super('reading generation is temporarily unavailable');
    this.name = 'ReadingGenerationUnavailableError';
  }
}
