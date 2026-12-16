import { prisonerProfileUrl, prisonerProfileBackLinkUrl, residentialServiceBackLinkUrl } from './linkHelpers'

import config from '../config'

const prisonerProfileBaseUrl = config.serviceUrls.prisonerProfile

describe('generate prisoner profile URL', () => {
  it.each([
    ['empty string', '', undefined, `${prisonerProfileBaseUrl}/prisoner/`],
    ['Prisoner number', '12345678', undefined, `${prisonerProfileBaseUrl}/prisoner/12345678`],
    [
      'Prisoner number and sub-path',
      '12345678',
      '/csra-history',
      `${prisonerProfileBaseUrl}/prisoner/12345678/csra-history`,
    ],
    ['null subPath', '12345678', null, `${prisonerProfileBaseUrl}/prisoner/12345678`],
    ['undefined subPath', '12345678', undefined, `${prisonerProfileBaseUrl}/prisoner/12345678`],
    ['empty subPath', '12345678', '', `${prisonerProfileBaseUrl}/prisoner/12345678`],
  ])('%s prisonerProfileUrl(%s)', (_: string, a: string, b: string, expected: string) => {
    expect(prisonerProfileUrl(a, b)).toEqual(expected)
  })

  describe('generate residential service back link URL', () => {
    it('preserves the cell view destination and an encoded return query', () => {
      const url = new URL(
        residentialServiceBackLinkUrl('MDI', 'cell-id', 'Back to landing', '/landing?sort=name&dir=asc'),
      )

      expect(url.origin + url.pathname).toEqual(`${config.serviceUrls.locationsInsidePrison}/save-backlink`)
      expect(Object.fromEntries(url.searchParams)).toEqual({
        service: 'prison-roll-count',
        backLinkText: 'Back to landing',
        returnPath: '/landing?sort=name&dir=asc',
        redirectPath: '/MDI/cell-id/view',
      })
    })

    it('uses the inactive cells destination and establishment roll return path', () => {
      const url = new URL(
        residentialServiceBackLinkUrl('MDI', 'wing-id', 'Back to Establishment Roll', '/', 'inactive-cells'),
      )

      expect(Object.fromEntries(url.searchParams)).toEqual({
        service: 'prison-roll-count',
        backLinkText: 'Back to Establishment Roll',
        returnPath: '/',
        redirectPath: '/MDI/wing-id/inactive-cells/',
      })
    })
  })
})

describe('generate prisoner profile back link URL', () => {
  it.each([
    [
      'empty strings',
      '',
      '',
      '',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=&redirectPath=/prisoner/`,
      undefined,
    ],
    [
      'backLinkText to "Back"',
      'Back',
      '',
      '',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=Back&returnPath=&redirectPath=/prisoner/`,
      undefined,
    ],
    [
      'backLinkText is encoded',
      'Back to previous page',
      '',
      '',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=Back%20to%20previous%20page&returnPath=&redirectPath=/prisoner/`,
      undefined,
    ],
    [
      'returnPath to /incoming-transfers',
      '',
      '/incoming-transfers',
      '',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=/incoming-transfers&redirectPath=/prisoner/`,
      undefined,
    ],
    [
      'redirectPath to prisoner number',
      '',
      '',
      '12345678',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=&redirectPath=/prisoner/12345678`,
      undefined,
    ],
    [
      'redirectPath to prisoner number and path',
      '',
      '',
      '12345678',
      '/csra-history',
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=&redirectPath=/prisoner/12345678/csra-history`,
      undefined,
    ],
    [
      'null subPath',
      '',
      '',
      '12345678',
      null,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=&redirectPath=/prisoner/12345678`,
      undefined,
    ],
    [
      'undefined subPath',
      '',
      '',
      '12345678',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=&redirectPath=/prisoner/12345678`,
      undefined,
    ],
    [
      'empty subPath',
      '',
      '',
      '12345678',
      '',
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=&returnPath=&redirectPath=/prisoner/12345678`,
      undefined,
    ],
    [
      'returnPath with sort query',
      'Back to list',
      '/list?sort=lastName',
      '12345678',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=Back%20to%20list&returnPath=%2Flist%3Fsort%3DlastName&redirectPath=/prisoner/12345678`,
    ],
    [
      'returnPath with sort and subPath',
      'Back to list',
      '/list?sort=date',
      '12345678',
      '/history',
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=Back%20to%20list&returnPath=%2Flist%3Fsort%3Ddate&redirectPath=/prisoner/12345678/history`,
    ],
    [
      'returnPath with sort query is encoded',
      'Back to list',
      '/overnights?sort=timeDateDeparted&direction=descending',
      '12345678',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=Back%20to%20list&returnPath=%2Fovernights%3Fsort%3DtimeDateDeparted%26direction%3Ddescending&redirectPath=/prisoner/12345678`,
    ],
    [
      'returnPath with sort and page query is encoded',
      'Back to list',
      '/overnights?sort=timeDateDeparted&direction=descending&page=3',
      '12345678',
      undefined,
      `${
        prisonerProfileBaseUrl
      }/save-backlink?service=prison-roll-count&backLinkText=Back%20to%20list&returnPath=%2Fovernights%3Fsort%3DtimeDateDeparted%26direction%3Ddescending%26page%3D3&redirectPath=/prisoner/12345678`,
    ],
  ])(
    '%s prisonerProfileBackLinkUrl(%s)',
    (
      _: string,
      backLinkText: string,
      returnPath: string,
      prisonerNumber: string,
      subPath: string | undefined,
      expected: string,
    ) => {
      expect(prisonerProfileBackLinkUrl(backLinkText, returnPath, prisonerNumber, subPath)).toEqual(expected)
    },
  )
})
