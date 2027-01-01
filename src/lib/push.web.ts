// Browser preview only: the demo draws its own notifications, see components/notices.tsx.
export const askPhone = async (): Promise<'yes' | 'no' | 'settings'> => 'yes';
export const usePush = (..._: unknown[]) => {};
export const forgetPhone = async () => {};
export const useAllowed = () => true;
