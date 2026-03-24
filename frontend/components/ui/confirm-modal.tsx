"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ConfirmModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "default";
  onConfirm: () => Promise<void> | void;
  closeOnOverlayClick?: boolean;
  closeOnEsc?: boolean;
};

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "确定",
  cancelText = "取消",
  variant = "default",
  onConfirm,
  closeOnOverlayClick = true,
  closeOnEsc = true,
}: ConfirmModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const safeOpenChange = (nextOpen: boolean) => {
    if (isSubmitting) return;
    onOpenChange(nextOpen);
  };

  const handleConfirm = async () => {
    if (isSubmitting) return;

    try {
      setIsSubmitting(true);
      await onConfirm();
      onOpenChange(false);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "操作失败，请稍后重试";
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDanger = variant === "danger";

  return (
    <Dialog open={open} onOpenChange={safeOpenChange}>
      <DialogContent
        className="z-[90] max-w-md rounded-2xl border border-white/15 bg-background/90 p-0 shadow-2xl dark:bg-zinc-900/90"
        overlayClassName="z-[80] bg-black/35 supports-backdrop-filter:backdrop-blur-md"
        showCloseButton={false}
        onEscapeKeyDown={(event) => {
          if (!closeOnEsc || isSubmitting) {
            event.preventDefault();
          }
        }}
        onPointerDownOutside={(event) => {
          if (!closeOnOverlayClick || isSubmitting) {
            event.preventDefault();
          }
        }}
        onInteractOutside={(event) => {
          if (isSubmitting) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="text-lg font-bold tracking-tight">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="mt-1 text-sm text-muted-foreground/90">
              {description}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <DialogFooter className="-mx-0 -mb-0 rounded-b-2xl border-t border-border/60 bg-transparent px-6 py-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => safeOpenChange(false)}
            disabled={isSubmitting}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant="default"
            className={cn(
              isDanger
                ? "bg-red-600 text-white hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600"
                : undefined
            )}
            onClick={handleConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting ? "处理中..." : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
