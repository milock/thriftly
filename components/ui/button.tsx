import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * default: the page's one main action, in ink. brand: the same, in green, when the page
 * leads to finding a store. outline: actions repeated in every row. ghost: icons and
 * controls that sit in a bar. Every size is 44px or more to a finger: the small ones
 * extend their tap area past their edge.
 */
const buttonVariants = cva(
  "group/button press relative inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/88",
        brand: "bg-brand text-brand-foreground hover:bg-brand/90",
        outline: "border-border bg-card hover:bg-accent aria-expanded:bg-accent",
        secondary: "bg-secondary text-secondary-foreground hover:bg-track aria-expanded:bg-track",
        ghost: "hover:bg-accent aria-expanded:bg-accent",
        destructive: "bg-destructive/5 text-destructive hover:bg-destructive/8",
        link: "underline decoration-border underline-offset-4 hover:decoration-current",
      },
      size: {
        default: "h-11 gap-2 px-4",
        sm: "h-9 gap-1.5 px-3 after:absolute after:inset-x-0 after:-inset-y-1",
        lg: "min-h-12 max-w-full gap-2 px-6 py-2 text-[0.9375rem] whitespace-normal",
        icon: "size-11",
        "icon-sm": "size-9 after:absolute after:-inset-1",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
