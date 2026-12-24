export class CommandError extends Error{

  constructor(message: string, options?:ErrorOptions){
    super(message, options);
    this.name = "CommandError";
  }
}
;
;
