import React from 'react';
import { Plus, LogIn } from 'lucide-react';
import { VaultView } from '../types/vault';

interface TopBarProps {
  isAuthenticated: boolean;
  activeView: VaultView;
  onNavigate: (view: VaultView) => void;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: Array<{ id: VaultView; label: string }> = [
  { id: 'vault', label: 'Vault' },
  { id: 'collections', label: 'Collections' },
  { id: 'purchased', label: 'Purchased' },
  { id: 'backup', label: 'Backup' },
];

export const TopBar: React.FC<TopBarProps> = ({
  isAuthenticated,
  activeView,
  onNavigate,
  onPrimaryAction,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-[#5B1827] bg-[#2E0911]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-8 px-6">
        <button
          type="button"
          onClick={() => onNavigate('vault')}
          className="font-display text-2xl font-bold tracking-tight text-[#FAF5F0] transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          ShelfKeep
        </button>

        {isAuthenticated ? (
          <nav aria-label="Vault navigation" className="flex items-center gap-6 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#FAF5F0] font-semibold'
                      : 'text-[#DFC8CC] hover:text-[#FAF5F0]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#FAF5F0]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            <span className="text-sm text-[#DFC8CC] whitespace-nowrap shrink-0">
              Cross-Store Wishlist Vault
            </span>
          </nav>
        )}

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FAF5F0] px-4 py-2 text-xs font-semibold text-[#3A0C16] transition-colors hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Product</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
