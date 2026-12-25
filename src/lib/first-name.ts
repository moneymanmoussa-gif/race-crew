// Apple shares a first name only once, so pass it from sign-in to the profile screen.
let name = '';
export const setFirstName = (n: string) => { name = n.slice(0, 24); };
export const getFirstName = () => name;
