/** An error that the API turns into a JSON response with this status. */
export class HttpError extends Error {
    constructor(
        public readonly status: 400 | 404 | 500 | 502 | 504,
        message: string
    ) {
        super(message);
    }
}
