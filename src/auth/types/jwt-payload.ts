/** Claims carried by an end-user access token. */
export interface JwtPayload {
  sub: string;
  typ: 'user';
  /** Session id — used for instant-logout revocation and refresh. */
  sid: string;
}
