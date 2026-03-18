import { LightningElement, api, track } from 'lwc';
import getRecipientAssignments from '@salesforce/apex/RecipientAssignmentController.getRecipientAssignments';
import {
    FlowAttributeChangeEvent,
    FlowNavigationBackEvent,
    FlowNavigationNextEvent
} from 'lightning/flowSupport';

export default class RecipientSelector extends LightningElement {
    @api recordId;
    @api varStepJson;
    @api availableActions = [];

    @track rows = [];
    @track selectedReporterIds = [];
    @track isLoading = false;
    @track errorMessage = '';
    @track showCancelModal = false;

    columns = [
        { label: 'Reporter', fieldName: 'reporterName', type: 'text' },
        { label: 'Assigned PO1', fieldName: 'po1Name', type: 'text' },
        { label: 'Assigned PO2', fieldName: 'po2Name', type: 'text' }
    ];

    // reporterId => { reporter: {...}, assigned: [...] }
    assignmentMap = new Map();

    // personId => { Id, Name, Label, Address }
    selectedRecipientsMap = new Map();

    connectedCallback() {
        this.loadData();
    }

    async loadData() {
        this.isLoading = true;
        this.errorMessage = '';
        this.rows = [];
        this.assignmentMap = new Map();

        try {
            const result = await getRecipientAssignments({ recordId: this.recordId });
            const data = Array.isArray(result) ? result : [];

            console.log('Apex result:', JSON.stringify(data));

            this.rows = data.map((item) => {
                const reporter = {
                    Id: item.reporterId,
                    Name: item.reporterName || '',
                    Label: item.reporterLabel || 'Reporter',
                    Address: item.reporterAddress || ''
                };

                const assigned = [];

                if (item.po1Id) {
                    assigned.push({
                        Id: item.po1Id,
                        Name: item.po1Name || '',
                        Label: item.po1Label || 'Assigned PO1',
                        Address: item.po1Address || ''
                    });
                }

                if (item.po2Id) {
                    assigned.push({
                        Id: item.po2Id,
                        Name: item.po2Name || '',
                        Label: item.po2Label || 'Assigned PO2',
                        Address: item.po2Address || ''
                    });
                }

                this.assignmentMap.set(item.reporterId, {
                    reporter,
                    assigned
                });

                return {
                    reporterId: item.reporterId,
                    reporterName: item.reporterName || '',
                    po1Name: item.po1Name || '',
                    po2Name: item.po2Name || ''
                };
            });

            console.log('Rows for datatable:', JSON.stringify(this.rows));
            this.publishFlowState();
        } catch (error) {
            this.errorMessage = this.normalizeError(error);
            console.error('Error loading recipient assignments:', error);
        } finally {
            this.isLoading = false;
        }
    }

    handleRowSelection(event) {
        const selectedRows = event.detail.selectedRows || [];

        // multiple rows selected at once
        this.selectedReporterIds = selectedRows.map((row) => row.reporterId);

        console.log('Selected reporter ids:', JSON.stringify(this.selectedReporterIds));

        this.rebuildSelectedRecipients();
        this.publishFlowState();
    }

    rebuildSelectedRecipients() {
        this.selectedRecipientsMap = new Map();

        this.selectedReporterIds.forEach((reporterId) => {
            const assignmentEntry = this.assignmentMap.get(reporterId);

            if (!assignmentEntry) {
                return;
            }

            const reporter = assignmentEntry.reporter;
            if (reporter && reporter.Id) {
                this.selectedRecipientsMap.set(reporter.Id, {
                    Id: reporter.Id,
                    Name: reporter.Name,
                    Label: reporter.Label,
                    Address: reporter.Address
                });
            }

            const assignedPeople = assignmentEntry.assigned || [];
            assignedPeople.forEach((person) => {
                if (person && person.Id) {
                    this.selectedRecipientsMap.set(person.Id, {
                        Id: person.Id,
                        Name: person.Name,
                        Label: person.Label,
                        Address: person.Address
                    });
                }
            });
        });
    }

    buildPayload() {
        const selectedRecipients = Array.from(this.selectedRecipientsMap.values());

        return {
            selectedReporterIds: this.selectedReporterIds,
            selectedRecipients: selectedRecipients,
            varRecipientCount: selectedRecipients.length
        };
    }

    publishFlowState() {
        const payload = this.buildPayload();
        const jsonString = JSON.stringify(payload);

        this.varStepJson = jsonString;
        this.dispatchEvent(new FlowAttributeChangeEvent('varStepJson', jsonString));

        console.log('Selected Reporter Count:', this.selectedReporterIds.length);
        console.log('Total Recipient Count:', payload.varRecipientCount);
        console.log('Selected Recipients:', JSON.stringify(payload.selectedRecipients));
        console.log('VarStepJson:', jsonString);
    }

    handlePrevious() {
        this.publishFlowState();

        if (this.availableActions.includes('BACK')) {
            this.dispatchEvent(new FlowNavigationBackEvent());
        }
    }

    handleNext() {
        this.publishFlowState();

        if (this.availableActions.includes('NEXT')) {
            this.dispatchEvent(new FlowNavigationNextEvent());
        }
    }

    openCancelModal() {
        this.showCancelModal = true;
    }

    closeCancelModal() {
        this.showCancelModal = false;
    }

    confirmCancel() {
        this.showCancelModal = false;
        this.selectedReporterIds = [];
        this.selectedRecipientsMap = new Map();
        this.publishFlowState();
    }

    normalizeError(error) {
        if (!error) {
            return 'Unknown error';
        }

        if (Array.isArray(error.body)) {
            return error.body.map((e) => e.message).join(', ');
        }

        if (error.body && typeof error.body.message === 'string') {
            return error.body.message;
        }

        if (typeof error.message === 'string') {
            return error.message;
        }

        return 'Failed to load recipient assignments.';
    }
}