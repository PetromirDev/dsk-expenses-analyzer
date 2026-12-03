import { useState, ChangeEvent } from 'react'
import { toast } from 'sonner'
import { getAllGroups, getBusinessGroupMappings, getCustomGroups } from './utils/xmlParser'
import { useXMLData } from './hooks/useXMLData'
import { useBusinessEditor } from './hooks/useBusinessEditor'
import { useGroupEditor } from './hooks/useGroupEditor'
import { useSettings } from './hooks/useSettings'
import { useVault } from './hooks/useVault'
import { WrongPinError, type VaultContents, type VaultMeta } from './services/vault'
import { applyCountryFilter, countryBreakdown } from './helpers/countryHelpers'
import { createFileInputHandler, fetchDemoFile } from './helpers/fileHelpers'
import { applyMonthFilter, filterData } from './helpers/dataHelpers'
import { Header } from './components/Header'
import { InfoBanner } from './components/InfoBanner'
import { UploadSection } from './components/UploadSection'
import { DataTable } from './components/DataTable'
import { SettingsPanel } from './components/SettingsPanel'
import { SubscriptionsTab } from './components/SubscriptionsTab'
import { MonthlyChart } from './components/MonthlyChart'
import { BusinessFilters } from './components/BusinessFilters'
import { AddGroupModal } from './components/AddGroupModal'
import { VaultUnlockCard } from './components/VaultUnlockCard'
import { VaultSaveCard } from './components/VaultSaveCard'
import { Footer } from './components/Footer'
import { AnalysisTab } from './components/analysis/AnalysisTab'
import { ChevronLeft } from 'lucide-react'
import type { AnalysisResult, BusinessSpending } from './types'

type Tab = 'overview' | 'analysis' | 'business' | 'subscriptions' | 'settings'

/** The file behind the data on screen, so it can be saved encrypted or locked again. */
interface LoadedFile extends VaultContents {
  isSaved: boolean
}

const FILE_READ_ERROR =
  'Грешка при четене на файла. Моля, уверете се, че файлът е валиден XML от ДСК.'

function buildVaultMeta(result: AnalysisResult, fileName: string): VaultMeta {
  const { transactions } = result
  return {
    fileName,
    importedAt: new Date().toISOString(),
    firstDate: transactions[transactions.length - 1]?.date ?? '',
    lastDate: transactions[0]?.date ?? '',
    transactionCount: transactions.length
  }
}

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [filterGroup, setFilterGroup] = useState<string>('')
  const [filterCountry, setFilterCountry] = useState<string>('')
  const [filterMonth, setFilterMonth] = useState<string>('')
  const [loadedFile, setLoadedFile] = useState<LoadedFile | null>(null)
  const [showAddGroupModal, setShowAddGroupModal] = useState(false)

  // Custom hooks
  const { data, loadXML, reset, reanalyzeData, reanalyzeWithBusinessUpdates } = useXMLData()
  const businessEditor = useBusinessEditor(reanalyzeWithBusinessUpdates)
  const groupEditor = useGroupEditor(reanalyzeData)
  const settings = useSettings(reanalyzeData)
  const vault = useVault()

  // File upload handlers
  const handleFileUpload = createFileInputHandler(
    async (text, fileName) => {
      const loaded = await loadXML(text)
      if (!loaded.success || !loaded.result) {
        toast.error(loaded.error instanceof Error ? loaded.error.message : FILE_READ_ERROR)
        return
      }
      setLoadedFile({ xml: text, meta: buildVaultMeta(loaded.result, fileName), isSaved: false })
    },
    (error) => {
      toast.error(FILE_READ_ERROR)
      console.error('Error parsing XML:', error)
    }
  )

  const handleLoadDemo = async () => {
    try {
      const text = await fetchDemoFile()
      await loadXML(text)
      setLoadedFile(null)
    } catch (error) {
      toast.error('Грешка при зареждане на Demo файла.')
      console.error('Error loading demo:', error)
    }
  }

  const handleImportSettings = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const result = await settings.handleImportSettings(text)
      toast.success(result.message)
    } catch (error) {
      toast.error('Невалиден файл с настройки.')
      console.error('Error importing settings:', error)
    }

    // Reset file input
    event.target.value = ''
  }

  // Business tab filter pipeline: search → month → country → group.
  // - businessMonthData: search + month — feeds the country options, so they
  //   never collapse when a country is selected.
  // - businessCountryData: search + month + country — the base the group filter
  //   narrows for the table.
  const businessSearchData = data
    ? (filterData(data.businessSpending, searchTerm, 'business') as BusinessSpending[])
    : []

  const businessMonthData = applyMonthFilter(businessSearchData, filterMonth)

  const businessCountryData = applyCountryFilter(businessMonthData, filterCountry)

  const countryOptions = countryBreakdown(businessMonthData)

  // Get filtered data
  const getFilteredData = () => {
    if (!data) return []

    if (activeTab === 'overview') {
      return filterData(data.monthlySpending, searchTerm, 'overview')
    } else {
      // Apply group filter on top of the search + country filtered data
      if (filterGroup) {
        return businessCountryData.filter((item) => item.group === filterGroup)
      }

      return businessCountryData
    }
  }

  const filteredData = getFilteredData()

  const filteredTotal = filteredData.reduce((sum, item) => sum + item.amount, 0)

  const switchTab = (tab: Tab) => {
    setActiveTab(tab)
    setSearchTerm('')
    setFilterGroup('')
    setFilterCountry('')
    setFilterMonth('')
  }

  // A wrong PIN propagates so the unlock card can say so; other failures end here.
  const handleUnlockVault = async (pin: string) => {
    let contents: VaultContents
    try {
      contents = await vault.unlock(pin)
    } catch (error) {
      if (error instanceof WrongPinError) throw error
      toast.error('Запазеният файл не може да бъде отворен.')
      return
    }

    const loaded = await loadXML(contents.xml)
    if (!loaded.success) {
      toast.error(FILE_READ_ERROR)
      return
    }
    setLoadedFile({ ...contents, isSaved: true })
  }

  const handleSaveVault = async (pin: string) => {
    if (!loadedFile) return
    try {
      await vault.save(loadedFile.xml, loadedFile.meta, pin)
      setLoadedFile({ ...loadedFile, isSaved: true })
    } catch {
      toast.error('Файлът не беше запазен. Опитайте отново.')
    }
  }

  const handleForgetVault = async () => {
    try {
      await vault.forget()
    } catch {
      toast.error('Запазеният файл не беше изтрит. Опитайте отново.')
    }
  }

  const closeFile = () => {
    reset()
    setLoadedFile(null)
    switchTab('overview')
  }

  const handleAddGroup = () => {
    setShowAddGroupModal(true)
  }

  const handleSaveNewGroup = () => {
    const success = groupEditor.addCustomGroup()
    if (success) {
      groupEditor.setNewGroupName('')
    }
    return success
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 to-indigo-100">
      <Header />

      <div
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 ${!!data ? 'pt-4' : 'pt-8'}`}
      >
        {!data ? (
          <InfoBanner />
        ) : (
          <button
            className="mb-6 text-sm text-gray-600 hover:text-gray-900 underline"
            onClick={closeFile}
          >
            <ChevronLeft className="inline-block mr-1" size={16} />
            Качи друг файл
          </button>
        )}

        {!data ? (
          <>
            {vault.summary && (
              <div className="mb-6">
                <VaultUnlockCard
                  savedAt={vault.summary.savedAt}
                  onUnlock={handleUnlockVault}
                  onForget={handleForgetVault}
                  isBusy={vault.isBusy}
                />
              </div>
            )}
            <UploadSection onFileUpload={handleFileUpload} onLoadDemo={handleLoadDemo} />
          </>
        ) : (
          <>
            {loadedFile && (
              <div className="mb-4">
                <VaultSaveCard
                  hasExistingVault={!!vault.summary}
                  onSave={handleSaveVault}
                  isBusy={vault.isBusy}
                  isSaved={loadedFile.isSaved}
                  meta={loadedFile.meta}
                  onLock={closeFile}
                />
              </div>
            )}

            {/* Centered Tab Navigation */}
            <div className="bg-white rounded-lg shadow mb-4">
              <div className="flex justify-center p-2 overflow-x-auto">
                <div className="inline-flex gap-1 p-1 bg-gray-100 rounded-lg min-w-max">
                  <button
                    onClick={() => switchTab('overview')}
                    className={`px-2 sm:px-6 py-2 sm:py-2.5 rounded-md font-medium transition-all text-xs sm:text-sm whitespace-nowrap ${
                      activeTab === 'overview'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Оглед
                  </button>
                  <button
                    onClick={() => switchTab('analysis')}
                    className={`px-2 sm:px-6 py-2 sm:py-2.5 rounded-md font-medium transition-all text-xs sm:text-sm whitespace-nowrap ${
                      activeTab === 'analysis'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Анализ
                  </button>
                  <button
                    onClick={() => switchTab('business')}
                    className={`px-2 sm:px-6 py-2 sm:py-2.5 rounded-md font-medium transition-all text-xs sm:text-sm whitespace-nowrap ${
                      activeTab === 'business'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    По търговци
                  </button>
                  <button
                    onClick={() => switchTab('subscriptions')}
                    className={`relative px-2 sm:px-6 py-2 sm:py-2.5 rounded-md font-medium transition-all text-xs sm:text-sm whitespace-nowrap ${
                      activeTab === 'subscriptions'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Абонаменти
                    {data.subscriptions.length > 0 && (
                      <span className="ml-1 sm:ml-1.5 inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 text-[10px] sm:text-xs font-bold text-white bg-indigo-600 rounded-full">
                        {data.subscriptions.length}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => switchTab('settings')}
                    className={`px-2 sm:px-6 py-2 sm:py-2.5 rounded-md font-medium transition-all text-xs sm:text-sm whitespace-nowrap ${
                      activeTab === 'settings'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Настройки
                  </button>
                </div>
              </div>
            </div>

            {/* Business Filters - Only show on business tab */}
            {activeTab === 'business' && (
              <BusinessFilters
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                selectedGroup={filterGroup}
                onGroupChange={setFilterGroup}
                allGroups={getAllGroups()}
                onAddGroup={handleAddGroup}
                filteredTotal={filteredTotal}
                currency={data.currency}
                countryOptions={countryOptions}
                selectedCountry={filterCountry}
                onCountryChange={setFilterCountry}
                monthOptions={data.monthlySpending}
                selectedMonth={filterMonth}
                onMonthChange={setFilterMonth}
              />
            )}

            {/* Add Group Modal */}
            <AddGroupModal
              isOpen={showAddGroupModal}
              onClose={() => setShowAddGroupModal(false)}
              groupName={groupEditor.newGroupName}
              onGroupNameChange={groupEditor.setNewGroupName}
              onSave={handleSaveNewGroup}
            />

            {/* Monthly Transactions Tab */}
            {activeTab === 'overview' && (
              <>
                <MonthlyChart data={data.monthlyChartData} currency={data.currency} />
                <DataTable
                  data={filteredData}
                  selectedView="overview"
                  currency={data.currency}
                  editingBusiness={businessEditor.editingBusiness}
                  editValue={businessEditor.editValue}
                  onEditValueChange={businessEditor.setEditValue}
                  onSaveEdit={() => businessEditor.saveEdit(data.businessSpending)}
                  onCancelEdit={businessEditor.cancelEdit}
                  onStartEdit={businessEditor.startEdit}
                  editingGroup={groupEditor.editingGroup}
                  selectedGroup={groupEditor.selectedGroup}
                  onGroupChange={groupEditor.setSelectedGroup}
                  onSaveGroup={groupEditor.saveGroup}
                  onCancelGroupEdit={groupEditor.cancelGroupEdit}
                  onStartGroupEdit={groupEditor.startGroupEdit}
                  allGroups={getAllGroups()}
                />
              </>
            )}

            {activeTab === 'analysis' && <AnalysisTab data={data} allGroups={getAllGroups()} />}

            {/* Business Transactions Tab */}
            {activeTab === 'business' && (
              <>
                <DataTable
                  data={filteredData}
                  selectedView="business"
                  currency={data.currency}
                  editingBusiness={businessEditor.editingBusiness}
                  editValue={businessEditor.editValue}
                  onEditValueChange={businessEditor.setEditValue}
                  onSaveEdit={() => businessEditor.saveEdit(data.businessSpending)}
                  onCancelEdit={businessEditor.cancelEdit}
                  onStartEdit={businessEditor.startEdit}
                  editingGroup={groupEditor.editingGroup}
                  selectedGroup={groupEditor.selectedGroup}
                  onGroupChange={groupEditor.setSelectedGroup}
                  onSaveGroup={groupEditor.saveGroup}
                  onCancelGroupEdit={groupEditor.cancelGroupEdit}
                  onStartGroupEdit={groupEditor.startGroupEdit}
                  allGroups={getAllGroups()}
                />
              </>
            )}

            {/* Subscriptions Tab */}
            {activeTab === 'subscriptions' && (
              <SubscriptionsTab subscriptions={data.subscriptions} currency={data.currency} />
            )}

            {/* Settings Tab */}
            {activeTab === 'settings' && (
              <SettingsPanel
                customMappings={settings.getCustomMappings()}
                onDeleteMapping={settings.deleteMapping}
                businessGroupMappings={getBusinessGroupMappings()}
                onFileUpload={handleFileUpload}
                onExportSettings={settings.handleExportSettings}
                onImportSettings={handleImportSettings}
                customGroups={getCustomGroups()}
                onDeleteGroup={groupEditor.deleteGroup}
              />
            )}
          </>
        )}
      </div>

      {data && <Footer />}
    </div>
  )
}

export default App
