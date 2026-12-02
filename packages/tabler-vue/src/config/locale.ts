export interface TablerLocale {
  close: string
  cancel: string
  pagination: string
  previous: string
  next: string
  pageLabel: string
  rowsPerPage: string
  showing: string
  loading: string
  retry: string
  loadFailed: string
  noResults: string
  addFilter: string
  clearFilters: string
  removeFilter: string
  filterField: string
  filterCondition: string
  filterValue: string
  filterAnd: string
  applyFilter: string
  filterOpContains: string
  filterOpEq: string
  filterOpNeq: string
  filterOpGt: string
  filterOpLt: string
  filterOpAfter: string
  filterOpBefore: string
  filterOpBetween: string
  filterOpPresent: string
  filterOpAbsent: string
  progressSteps: string
  breadcrumb: string
  signal: string
  starRating: string
  avatarOverflow: string
  remove: string
  removeTag: string
  progress: string
  carousel: string
  slideLabel: string
  showSlide: string
  pauseSlides: string
  playSlides: string
  notifications: string
  more: string
  copy: string
  copied: string
  passwordStrength: string
  strengthWeak: string
  strengthFair: string
  strengthGood: string
  strengthStrong: string
  sortableMoved: string
  skipToContent: string
  navbar: string
  navbarToggle: string
  sidebar: string
}

export const defaultLocale: Readonly<TablerLocale> = Object.freeze({
  close: 'Close',
  cancel: 'Cancel',
  pagination: 'Pagination',
  previous: 'Previous',
  next: 'Next',
  pageLabel: 'Page {page}',
  rowsPerPage: 'Rows per page',
  showing: 'Showing {from} to {to} of {total}',
  loading: 'Loading',
  retry: 'Retry',
  loadFailed: 'Something went wrong.',
  noResults: 'No results',
  addFilter: 'Add filter',
  clearFilters: 'Clear all',
  removeFilter: 'Remove filter: {label}',
  filterField: 'Field',
  filterCondition: 'Condition',
  filterValue: 'Value',
  filterAnd: 'and',
  applyFilter: 'Apply',
  filterOpContains: 'contains',
  filterOpEq: 'is',
  filterOpNeq: 'is not',
  filterOpGt: 'greater than',
  filterOpLt: 'less than',
  filterOpAfter: 'after',
  filterOpBefore: 'before',
  filterOpBetween: 'between',
  filterOpPresent: 'is set',
  filterOpAbsent: 'is not set',
  progressSteps: '{value} of {total} steps',
  breadcrumb: 'Breadcrumb',
  signal: 'Signal {level} of {bars}',
  starRating: '{value} out of {max}',
  avatarOverflow: '{count} more',
  remove: 'Remove',
  removeTag: 'Remove {label}',
  progress: 'Progress',
  carousel: 'Carousel',
  slideLabel: '{index} of {total}',
  showSlide: 'Show slide {index}',
  pauseSlides: 'Stop slide rotation',
  playSlides: 'Start slide rotation',
  notifications: 'Notifications',
  more: 'More',
  copy: 'Copy',
  copied: 'Copied',
  passwordStrength: 'Password strength',
  strengthWeak: 'Weak',
  strengthFair: 'Fair',
  strengthGood: 'Good',
  strengthStrong: 'Strong',
  sortableMoved: 'Moved to position {position} of {total}',
  skipToContent: 'Skip to main content',
  navbar: 'Main',
  navbarToggle: 'Toggle navigation',
  sidebar: 'Sidebar',
})
