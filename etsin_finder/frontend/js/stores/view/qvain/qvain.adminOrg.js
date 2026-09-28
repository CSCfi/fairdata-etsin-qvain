import { observable, actionBound, computed } from 'mobx'

class QvainAdminOrg {
  constructor(Env, Auth, Locale, Qvain) {
    this.Env = Env
    this.Auth = Auth
    this.Locale = Locale
    this.Qvain = Qvain
  }

  @observable accessor selectedAdminOrg

  @observable accessor confirmationSelected = false

  @computed get adminOrgOptions() {
    const options = this.Auth.user.availableAdminOrganizations.map(org => ({
      value: org.id,
      label: this.Locale.getValueTranslation(org.pref_label),
      allowManualREMSApproval: org.allow_manual_rems_approval,
    }))
    if (!options.find(org => org.value === this.Auth.user.defaultAdminOrganization?.id)) {
      options.push({
        value: 'not-selected',
        label: this.Locale.getValueTranslation({ en: '<Not selected>', fi: '<Ei valittu>' }),
      })
    }
    return options
  }

  @computed get adminOrgs() {
    return this.Auth.user.adminOrganizations || []
  }

  @actionBound setSelectedAdminOrg(adminOrg) {
    if (adminOrg?.value === this.selectedAdminOrg?.value) {
      return
    }
    this.selectedAdminOrg = adminOrg
    this.setConfirmationSelected(false)
  }

  @actionBound selectDefaultAdminOrg() {
    if (this.Qvain.isNewDataset) {
      let defaultAdminOrg
      if (this.Auth.user?.defaultAdminOrganization === null) {
        defaultAdminOrg = this.adminOrgOptions.find(org => org.value === 'not-selected')
      } else {
        defaultAdminOrg = this.adminOrgOptions.find(
          org => org.value === this.Auth.user?.defaultAdminOrganization?.id
        )
      }

      this.setSelectedAdminOrg(defaultAdminOrg)
    } else {
      let originalAdminOrg
      if (!this.Qvain.original?.metadata_owner_admin_org) {
        originalAdminOrg = this.adminOrgOptions.find(org => org.value === 'not-selected')
      } else {
        originalAdminOrg = this.adminOrgOptions.find(
          org => org.value === this.Qvain.original?.metadata_owner_admin_org
        )
      }
      this.setSelectedAdminOrg(originalAdminOrg)
      this.setConfirmationSelected(true)
    }
  }
  @actionBound reset() {
    this.selectDefaultAdminOrg()
    this.setConfirmationSelected(false)
  }

  @actionBound setConfirmationSelected(confirmationSelected) {
    this.confirmationSelected = confirmationSelected
    this.Qvain.Submit.prevalidate()
  }
}
export default QvainAdminOrg
