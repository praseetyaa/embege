"use client"

import { useState, useRef, useEffect, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import { Search, ChevronDown, Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface CategorySelectProps {
  value?: string | null
  onChange: (value: string) => void
  categories: string[]
  placeholder?: string
  className?: string
}

export function CategorySelect({
  value,
  onChange,
  categories,
  placeholder = "Pilih Kategori",
  className,
}: CategorySelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 240,
  })

  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const dropdownRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  // Filter categories by search query
  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories
    const query = searchQuery.toLowerCase().trim()
    return categories.filter((cat) => cat.toLowerCase().includes(query))
  }, [categories, searchQuery])

  // Update floating popover position
  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return
    const rect = buttonRef.current.getBoundingClientRect()
    const dropdownHeight = 280
    const spaceBelow = window.innerHeight - rect.bottom

    let top = rect.bottom + 4
    if (spaceBelow < dropdownHeight && rect.top > dropdownHeight) {
      // Buka ke atas jika ruang bawah sempit
      top = rect.top - dropdownHeight - 4
    }

    const width = Math.max(rect.width, 240)
    let left = rect.left
    if (left + width > window.innerWidth - 12) {
      left = window.innerWidth - width - 12
    }

    setCoords({ top, left, width })
  }, [])

  // Toggle dropdown
  const toggleDropdown = () => {
    if (!isOpen) {
      updatePosition()
      setIsOpen(true)
      setSearchQuery("")
    } else {
      setIsOpen(false)
    }
  }

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      updatePosition()
      const timer = setTimeout(() => {
        searchInputRef.current?.focus()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [isOpen, updatePosition])

  // Reposition on window scroll or resize
  useEffect(() => {
    if (!isOpen) return

    const handleScrollOrResize = () => {
      updatePosition()
    }

    window.addEventListener("scroll", handleScrollOrResize, true)
    window.addEventListener("resize", handleScrollOrResize)

    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true)
      window.removeEventListener("resize", handleScrollOrResize)
    }
  }, [isOpen, updatePosition])

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen])

  // Keyboard Enter on search box to pick first item
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      if (filteredCategories.length > 0) {
        onChange(filteredCategories[0])
        setIsOpen(false)
        setSearchQuery("")
      }
    }
  }

  return (
    <div className="relative inline-block w-full">
      <button
        type="button"
        ref={buttonRef}
        onClick={toggleDropdown}
        className={cn(
          "w-full p-2 border rounded text-sm bg-white text-left flex items-center justify-between gap-1 transition-all focus:outline-none",
          isOpen
            ? "border-blue-500 ring-1 ring-blue-500 shadow-xs"
            : "border-slate-200 hover:border-slate-300",
          !value && "text-slate-400",
          className
        )}
      >
        <span className="truncate flex-1 font-medium text-slate-800 text-xs sm:text-sm">
          {value || placeholder}
        </span>
        <ChevronDown
          className={cn(
            "w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200",
            isOpen && "rotate-180 text-blue-600"
          )}
        />
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              zIndex: 9999,
            }}
            className="bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col animate-scale-in"
          >
            {/* Search Box Header */}
            <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Ketik untuk mencari kategori..."
                className="w-full bg-transparent text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* List Item Kategori */}
            <div className="max-h-56 overflow-y-auto p-1 divide-y divide-slate-50">
              {filteredCategories.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  Kategori &quot;{searchQuery}&quot; tidak ditemukan
                </div>
              ) : (
                filteredCategories.map((cat) => {
                  const isSelected = value === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        onChange(cat)
                        setIsOpen(false)
                        setSearchQuery("")
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 text-xs sm:text-sm rounded-lg flex items-center justify-between transition-colors cursor-pointer",
                        isSelected
                          ? "bg-blue-50 text-blue-700 font-semibold"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      <span className="truncate">{cat}</span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-blue-600 shrink-0 ml-2" />
                      )}
                    </button>
                  )
                })
              )}
            </div>

            {/* Footer Information */}
            <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 flex justify-between items-center">
              <span>
                {filteredCategories.length} dari {categories.length} kategori
              </span>
              {searchQuery && filteredCategories.length > 0 && (
                <span className="text-blue-600 font-medium">↵ Enter pilih pertama</span>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
