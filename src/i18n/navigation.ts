import { createNavigation } from "next-intl/navigation";
import type { ComponentProps } from "react";
import { routing } from "./routing";

const nav = createNavigation(routing);

type BaseLinkProps = ComponentProps<typeof nav.Link>;
export type AppLinkProps = Omit<BaseLinkProps, "href"> & {
  href: string | BaseLinkProps["href"];
};

export const Link = nav.Link as React.ComponentType<AppLinkProps>;
export const redirect = nav.redirect as unknown as (
  args: { href: string | Record<string, unknown>; locale: string },
  ...rest: unknown[]
) => never;
export const usePathname = nav.usePathname as () => string;
export const useRouter = () => {
  const router = nav.useRouter();
  return router as unknown as {
    push: (
      href: string | Record<string, unknown>,
      options?: { locale?: string; scroll?: boolean },
    ) => void;
    replace: (
      href: string | Record<string, unknown>,
      options?: { locale?: string; scroll?: boolean },
    ) => void;
    back: () => void;
    forward: () => void;
    refresh: () => void;
    prefetch: (href: string) => void;
  };
};
export const getPathname = nav.getPathname;
