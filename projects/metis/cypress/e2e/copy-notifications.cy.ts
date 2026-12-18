context('metis-ui', () => {
  const msgCopied = 'The task info has been copied';
  const selNotification = '.success-notification';
  const selOrb = '.orb-status';

  beforeEach(() => {
    cy.visit('/dataset/log/0', {
      onBeforeLoad(win) {
        cy.stub(win.navigator.clipboard, 'writeText').resolves().as('copy');
      }
    });
    cy.get(selNotification).should('not.exist');
  });

  it('notify copied (dashboard)', () => {
    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        cy.stub(win.navigator.clipboard, 'writeText').resolves().as('copy');
      }
    });
    cy.get(selNotification).should('not.exist');

    cy.get('.ongoing-executions .tooltip').eq(0).dblclick();
    cy.get(selNotification).contains(msgCopied).should('exist');
  });

  it('notify copied (actionbar)', () => {
    const selActionBar = '.dataset-actionbar';
    const selBtnCopy = selActionBar + ' .status .copy';

    cy.get(selBtnCopy).dblclick();
    cy.get(selNotification).contains(msgCopied).should('exist');
  });

  it('notify copied (last execution orbs)', () => {
    cy.get(`.last-execution ${selOrb}`).eq(0).dblclick();
    cy.get(selNotification).contains(msgCopied).should('exist');
  });

  it('notify copied (history)', () => {
    const selBtnHeader = '.history .head-text-wrapper';
    cy.get(selBtnHeader).eq(0).dblclick();
    cy.get(selNotification).contains(msgCopied).should('exist');
  });

  it('notify copied (history orbs)', () => {
    cy.get(`.history ${selOrb}`).eq(0).dblclick();
    cy.get(selNotification).contains(msgCopied).should('exist');
  });
});
