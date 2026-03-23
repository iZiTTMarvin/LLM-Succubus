"use client";

import { useChatStore } from '@/stores/chatStore';
import { MoonIcon, SunIcon, ChevronDownIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useState, useRef, useEffect } from 'react';

export function TopNav() {
  const { 
    models, 
    selectedModel, 
    selectedModelId, 
    setSelectedModel,
    theme, 
    toggleTheme 
  } = useChatStore();
  
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 点击外部关闭下拉菜单
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-background">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-semibold">Chat Marvin</h1>
      </div>

      {/* 右侧操作区 */}
      <div className="flex items-center gap-2">
        {/* 模型选择器 */}
        <div className="relative" ref={dropdownRef}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="gap-1 min-w-[120px] justify-between"
          >
            <span className="truncate">{selectedModel?.name || '选择模型'}</span>
            <ChevronDownIcon className={cn(
              "size-4 transition-transform",
              isDropdownOpen && "rotate-180"
            )} />
          </Button>
          
          {isDropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-56 rounded-md border bg-popover shadow-lg z-50">
              <div className="py-1 max-h-60 overflow-y-auto">
                {models.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-muted-foreground">暂无可用模型</p>
                ) : (
                  models.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => {
                        setSelectedModel(model.id);
                        setIsDropdownOpen(false);
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 text-sm hover:bg-accent",
                        selectedModelId === model.id && "bg-accent text-accent-foreground"
                      )}
                    >
                      <p className="font-medium">{model.name}</p>
                      <p className="text-xs text-muted-foreground">{model.provider}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* 主题切换 */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label="切换主题"
        >
          {theme === 'dark' ? (
            <SunIcon className="size-5" />
          ) : (
            <MoonIcon className="size-5" />
          )}
        </Button>
      </div>
    </header>
  );
}
