export class CreateTarotReadingCommand {
  constructor(
    readonly sub: string,
    readonly question: string,
  ) {}
}
