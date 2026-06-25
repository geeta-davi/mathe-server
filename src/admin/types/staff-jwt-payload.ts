/** Claims carried by a staff access JWT. `typ` discriminates it from user tokens. */
export interface StaffJwtPayload {
  sub: string;
  email: string;
  typ: 'staff';
  sid: string;
}
