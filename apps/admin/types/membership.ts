import type { Membership } from '@politigraph/graphql/genql';

export enum RepresentativeLabel {
	District = 'แบ่งเขต',
	Partylist = 'บัญชีรายชื่อ',
}

export type MembershipMode = 'new' | 'edited' | 'deleted';

export type MembershipDates = {
	start: string | null;
	end: string | null;
	isCurrent: boolean;
};

export type MembershipProp = {
	id: string;
	start_date: string | null;
	end_date: string | null;
	is_current: boolean;
	order: number | null;
	label: string | null;
	district_number: number | null;
	list_number: number | null;
	province: string | null;
	links: Array<{
		id: string;
		url: string;
		note: string | null;
	}>;
	post: {
		id: string;
		role: string;
		organization: {
			id: string;
			name: string;
			classification: string;
		};
	};
	member?: { id: string; name: string } | null;
	memberType?: 'Person' | 'Organization' | '';
	mode?: MembershipMode;
};

export type OriginalMembership = Partial<Membership> &
	Pick<MembershipProp, 'memberType' | 'mode'>;
