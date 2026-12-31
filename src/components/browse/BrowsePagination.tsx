'use client';

import { useTranslation } from 'react-i18next';

interface BrowsePaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function BrowsePagination({
  currentPage,
  totalPages,
  onPageChange,
  className = '',
}: BrowsePaginationProps) {
  const { t } = useTranslation();

  if (totalPages <= 1) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2 bg-white/5 p-3 rounded-[2rem] border border-white/5 backdrop-blur-md ${className}`}
    >
      <PaginationButton
        icon="|←"
        onClick={() => onPageChange(1)}
        disabled={currentPage === 1}
        title={t('browse.pageFirst')}
      />
      <PaginationButton
        icon="←"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
        title={t('common.previous')}
      />

      <div className="h-8 w-px bg-white/10 mx-2 hidden sm:block" />

      <div className="flex items-center gap-1">
        {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
          let pageNum = currentPage;
          if (totalPages <= 5) pageNum = i + 1;
          else if (currentPage <= 3) pageNum = i + 1;
          else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
          else pageNum = currentPage - 2 + i;

          return (
            <button
              key={pageNum}
              onClick={() => onPageChange(pageNum)}
              className={`min-w-[44px] min-h-[44px] rounded-xl text-xs font-black transition-all ${
                currentPage === pageNum
                  ? 'bg-blue-600 text-white shadow-xl shadow-blue-600/20 scale-110'
                  : 'bg-white/5 text-white/40 hover:bg-white/10'
              }`}
            >
              {pageNum}
            </button>
          );
        })}
      </div>

      <div className="h-8 w-px bg-white/10 mx-2 hidden sm:block" />

      <PaginationButton
        icon="→"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage === totalPages}
        title={t('common.next')}
      />

      <div className="flex items-center gap-1 ml-2">
        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 5))}
          disabled={currentPage > totalPages - 5}
          className="px-3 py-2 rounded-xl bg-white/5 border border-white/5 text-[10px] font-black text-white/40 hover:text-blue-400 hover:bg-blue-400/10 transition-all disabled:opacity-20 min-w-[44px] min-h-[44px]"
        >
          +5
        </button>
        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 10))}
          disabled={currentPage > totalPages - 10}
          className="px-3 py-2 rounded-xl bg-white/5 border border-white/5 text-[10px] font-black text-white/40 hover:text-blue-400 hover:bg-blue-400/10 transition-all disabled:opacity-20 min-w-[44px] min-h-[44px]"
        >
          +10
        </button>
      </div>

      <div className="h-8 w-px bg-white/10 mx-2 hidden sm:block" />

      <PaginationButton
        icon="→|"
        onClick={() => onPageChange(totalPages)}
        disabled={currentPage === totalPages}
        title={t('browse.pageLast')}
      />
    </div>
  );
}

function PaginationButton({
  icon,
  onClick,
  disabled,
  title,
}: {
  icon: string;
  onClick: () => void;
  disabled: boolean;
  title: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-sm font-black transition-all hover:bg-white/10 active:scale-95 disabled:opacity-20 disabled:pointer-events-none"
    >
      {icon}
    </button>
  );
}
