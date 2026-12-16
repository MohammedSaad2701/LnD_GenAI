export class CareerResearchError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
